<script lang="ts">
  import {
    listSubjects,
    listChapters,
    createSubject,
    createChapter,
    createChaptersBulk,
    updateChapter,
    deleteChapter,
    deleteSubject,
    getTargetScore,
    type ChapterInput,
  } from "./db";
  import { isTicked, pyqPercent } from "./derive";
  import type { Chapter, Subject } from "./types";

  let { userId }: { userId: string } = $props();

  let subjects = $state<Subject[]>([]);
  let chapters = $state<Chapter[]>([]);
  let loading = $state(true);
  let error = $state("");
  // PYQ target % for the derived tick rule; loaded from Settings (default 60).
  let target = $state(60);
  // Each subject gets its own page: null shows the subject list, a set id shows
  // that subject's chapters.
  let openSubjectId = $state<string | null>(null);
  const openSubject = $derived(subjects.find((s) => s.id === openSubjectId) ?? null);
  const openChapters = $derived(openSubject ? chaptersFor(openSubject.id) : []);
  const openDone = $derived(openChapters.filter((c) => isTicked(c, target)).length);

  let newSubjectName = $state("");
  let newSubjectExam = $state("");
  let newChapterName = $state<Record<string, string>>({});
  let pasteText = $state<Record<string, string>>({});

  async function load() {
    error = "";
    try {
      const [s, c, t] = await Promise.all([
        listSubjects(userId),
        listChapters(userId),
        getTargetScore(userId),
      ]);
      subjects = s;
      chapters = c;
      target = t;
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    } finally {
      loading = false;
    }
  }

  $effect(() => {
    load();
  });

  function chaptersFor(subjectId: string): Chapter[] {
    return chapters.filter((c) => c.subject_id === subjectId);
  }

  function progressText(subjectId: string): string {
    const chs = chaptersFor(subjectId);
    const done = chs.filter((c) => isTicked(c, target)).length;
    return `${done}/${chs.length} ticked`;
  }

  function numOrNull(input: HTMLInputElement): number | null {
    return input.value === "" ? null : Number(input.value);
  }

  // PYQ% is derived from the raw counts: (correct / total) * 100.
  // Null when total is 0 or empty (avoids divide-by-zero; chapter stays unticked).
  async function savePyq(ch: Chapter, correct: number | null, total: number | null) {
    const score = pyqPercent(correct, total);
    try {
      await updateChapter(ch.id, {
        pyq_correct: correct,
        pyq_total: total,
        pyq_score: score,
      });
      await load();
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  }

  async function addSubject() {
    const name = newSubjectName.trim();
    if (!name) return;
    try {
      await createSubject(userId, name, newSubjectExam.trim() || null);
      newSubjectName = "";
      newSubjectExam = "";
      await load();
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  }

  async function removeSubject(s: Subject) {
    if (!confirm(`Delete subject "${s.name}"? Its chapters will be hidden.`)) return;
    try {
      await deleteSubject(s.id);
      if (openSubjectId === s.id) openSubjectId = null;
      await load();
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  }

  async function addChapter(subjectId: string) {
    const name = (newChapterName[subjectId] ?? "").trim();
    if (!name) return;
    try {
      await createChapter(userId, subjectId, { name });
      newChapterName[subjectId] = "";
      await load();
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  }

  async function addChaptersBulk(subjectId: string) {
    const text = (pasteText[subjectId] ?? "").trim();
    if (!text) return;
    const names = text
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (names.length === 0) return;
    try {
      await createChaptersBulk(userId, subjectId, names);
      pasteText[subjectId] = "";
      await load();
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  }

  async function saveField(ch: Chapter, field: keyof ChapterInput, value: unknown) {
    try {
      await updateChapter(ch.id, { [field]: value } as ChapterInput);
      await load();
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  }

  async function removeChapter(ch: Chapter) {
    if (!confirm(`Delete chapter "${ch.name}"?`)) return;
    try {
      await deleteChapter(ch.id);
      await load();
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  }

  // Reorder within the subject: swap sort_order with the neighbour. Both rows
  // go through the normal dirty-write path, so the new order syncs to other
  // devices (push dirty → pull latest-wins).
  async function moveChapter(ch: Chapter, dir: -1 | 1) {
    const list = chaptersFor(ch.subject_id);
    const idx = list.findIndex((c) => c.id === ch.id);
    const neighbor = list[idx + dir];
    if (!neighbor) return;
    try {
      await updateChapter(ch.id, { sort_order: neighbor.sort_order });
      await updateChapter(neighbor.id, { sort_order: ch.sort_order });
      await load();
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  }
</script>

<main>
  <h1>Chapters</h1>

  {#if error}<p class="err">{error}</p>{/if}
  {#if loading}
    <p>Loading…</p>
  {:else if openSubject}
    <button class="link back" onclick={() => (openSubjectId = null)}>← All subjects</button>
    <section class="subject">
      <div class="subject-head">
        <h2>
          {openSubject.name}
          {#if openSubject.exam_date}<span class="exam">— exam {openSubject.exam_date}</span>{/if}
        </h2>
        <button class="link danger" onclick={() => removeSubject(openSubject)}>Delete</button>
      </div>

      <p class="hint">{openDone} of {openChapters.length} chapters ticked.</p>

      <ul class="chapters">
        {#each openChapters as ch, i (ch.id)}
          <li class="chapter">
            <span class="move">
              <button
                class="move-btn"
                aria-label="Move up"
                title="Move up"
                disabled={i === 0}
                onclick={() => moveChapter(ch, -1)}
              >
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="3"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M5 15l7-7 7 7" />
                </svg>
              </button>
              <button
                class="move-btn"
                aria-label="Move down"
                title="Move down"
                disabled={i === openChapters.length - 1}
                onclick={() => moveChapter(ch, 1)}
              >
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="3"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M5 9l7 7 7-7" />
                </svg>
              </button>
            </span>
            <span class="tick" title={isTicked(ch, target) ? "Ticked" : "Not ticked"}>
              {isTicked(ch, target) ? "✓" : "○"}
            </span>
            <input
              class="name"
              value={ch.name}
              onblur={(e) => saveField(ch, "name", e.currentTarget.value)}
            />
            <label class="field">
              <span class="field-label">Marks</span>
              <input
                class="marks"
                type="number"
                value={ch.marks_weightage ?? ""}
                onchange={(e) => saveField(ch, "marks_weightage", numOrNull(e.currentTarget))}
              />
            </label>
            <select
              value={ch.strength ?? "not_started"}
              onchange={(e) => saveField(ch, "strength", e.currentTarget.value)}
            >
              <option value="not_started">not started</option>
              <option value="strong">strong</option>
              <option value="weak">weak</option>
            </select>
            <label class="check">
              <input
                type="checkbox"
                checked={ch.one_shot_done === 1}
                onchange={(e) => saveField(ch, "one_shot_done", e.currentTarget.checked)}
              />
              1-shot
            </label>
            <label class="check">
              <input
                type="checkbox"
                checked={ch.notes_done === 1}
                onchange={(e) => saveField(ch, "notes_done", e.currentTarget.checked)}
              />
              notes
            </label>
            <span class="field">
              <span class="field-label">PYQ correct / total</span>
              <span class="pyq-inline">
                <input
                  class="pyq"
                  type="number"
                  aria-label="PYQ correct"
                  min="0"
                  value={ch.pyq_correct ?? ""}
                  onchange={(e) => savePyq(ch, numOrNull(e.currentTarget), ch.pyq_total)}
                />
                <span class="sep">/</span>
                <input
                  class="pyq"
                  type="number"
                  aria-label="PYQ total"
                  min="0"
                  value={ch.pyq_total ?? ""}
                  onchange={(e) => savePyq(ch, ch.pyq_correct, numOrNull(e.currentTarget))}
                />
                <span class="pct" title="PYQ % = correct / total × 100">
                  {ch.pyq_score !== null ? Math.round(ch.pyq_score) + "%" : "—"}
                </span>
              </span>
            </span>
            <input
              class="rev"
              type="date"
              value={ch.last_revised ?? ""}
              onchange={(e) => saveField(ch, "last_revised", e.currentTarget.value || null)}
            />
            <button class="link danger" onclick={() => removeChapter(ch)}>✕</button>
          </li>
        {/each}
      </ul>

      <div class="add-chapter">
        <label class="field grow">
          <span class="field-label">Chapter name</span>
          <input
            bind:value={newChapterName[openSubject.id]}
            onkeydown={(e) => e.key === "Enter" && addChapter(openSubject.id)}
          />
        </label>
        <button onclick={() => addChapter(openSubject.id)}>Add</button>
      </div>
      <details class="paste">
        <summary>Paste a list of chapters</summary>
        <textarea
          placeholder="One chapter per line (or comma-separated)"
          bind:value={pasteText[openSubject.id]}
        ></textarea>
        <button onclick={() => addChaptersBulk(openSubject.id)}>Add all</button>
      </details>
    </section>
  {:else}
    <section class="add-subject">
      <label class="field grow">
        <span class="field-label">Subject name</span>
        <input bind:value={newSubjectName} />
      </label>
      <label class="field">
        <span class="field-label">Exam date</span>
        <input type="date" bind:value={newSubjectExam} />
      </label>
      <button class="primary" onclick={addSubject}>Add subject</button>
    </section>

    {#if subjects.length === 0}
      <p class="hint">No subjects yet. Add one above.</p>
    {:else}
      <ul class="subject-list">
        {#each subjects as s (s.id)}
          <li>
            <button class="subject-card" onclick={() => (openSubjectId = s.id)}>
              <span class="s-name">{s.name}</span>
              {#if s.exam_date}<span class="exam">exam {s.exam_date}</span>{/if}
              <span class="s-progress">{progressText(s.id)}</span>
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  {/if}
</main>

<style>
  main {
    max-width: 860px;
    margin: 1rem auto;
    padding: 0 1rem 3rem;
  }
  .add-subject {
    display: flex;
    gap: 0.5rem;
    margin: 1rem 0;
    flex-wrap: wrap;
    align-items: flex-end;
  }
  .back {
    margin: 0.25rem 0 0.75rem;
  }
  .subject-list {
    list-style: none;
    padding: 0;
    margin: 0.5rem 0;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }
  .subject-card {
    display: flex;
    align-items: baseline;
    gap: 0.75rem;
    width: 100%;
    text-align: left;
    padding: 0.85rem 1rem;
    background: var(--surface);
  }
  .s-name {
    font-weight: 700;
    font-size: 1.05rem;
  }
  .s-progress {
    margin-left: auto;
    color: var(--muted);
    font-size: 0.85rem;
    font-variant-numeric: tabular-nums;
  }
  .subject {
    background: var(--surface);
    border: var(--border) solid var(--ink);
    border-radius: var(--radius);
    box-shadow: 4px 4px 0 var(--shadow);
    padding: 0.85rem 1rem;
    margin: 0.5rem 0 1rem;
  }
  .subject-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }
  .subject-head h2 {
    margin: 0;
  }
  .exam {
    color: var(--muted);
    font-weight: normal;
    font-size: 0.9rem;
  }
  .chapters {
    list-style: none;
    padding: 0;
    margin: 0.6rem 0;
  }
  .chapter {
    display: flex;
    align-items: flex-end;
    gap: 0.4rem;
    padding: 0.35rem 0;
    flex-wrap: wrap;
  }
  .tick {
    width: 1.6rem;
    font-size: 1.4rem; /* the done-marker reads at a glance — lead size */
    text-align: center;
    color: var(--success);
    font-weight: 700;
  }
  .move {
    display: flex;
    align-items: center;
    gap: 0.25rem;
  }
  .move-btn {
    padding: 0.3rem 0.45rem;
    display: inline-flex;
    align-items: center;
    color: var(--muted);
  }
  .move-btn:hover:not(:disabled) {
    color: var(--ink);
  }
  .chapter .name {
    flex: 1 1 160px;
    min-width: 120px;
  }
  .chapter .marks,
  .chapter .pyq {
    width: 5rem;
  }
  .chapter input,
  .chapter select {
    padding: 0.3rem;
  }
  .sep {
    color: var(--muted);
  }
  .pct {
    min-width: 3rem;
    text-align: right;
    font-variant-numeric: tabular-nums;
    font-weight: 700;
  }
  .check {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    font-size: 1.05rem;
    font-weight: 700;
    white-space: nowrap;
    cursor: pointer;
    user-select: none;
  }
  .add-chapter {
    display: flex;
    gap: 0.5rem;
    margin-top: 0.6rem;
    align-items: flex-end;
  }
  .paste {
    margin-top: 0.6rem;
  }
  .paste textarea {
    width: 100%;
    min-height: 80px;
    margin: 0.4rem 0;
  }
</style>