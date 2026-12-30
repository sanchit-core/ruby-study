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
    type ChapterInput,
  } from "./db";
  import type { Chapter, Subject } from "./types";

  let { userId, onSignOut }: { userId: string; onSignOut: () => void } = $props();

  // Default target for the derived "ticked" rule. Editable in Settings (Phase 4).
  const TARGET = 60;

  let subjects = $state<Subject[]>([]);
  let chapters = $state<Chapter[]>([]);
  let loading = $state(true);
  let error = $state("");

  let newSubjectName = $state("");
  let newSubjectExam = $state("");
  let newChapterName = $state<Record<string, string>>({});
  let pasteText = $state<Record<string, string>>({});

  async function load() {
    error = "";
    try {
      const [s, c] = await Promise.all([listSubjects(userId), listChapters(userId)]);
      subjects = s;
      chapters = c;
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

  // Complete/ticked only when ALL THREE hold: one-shot done, notes done, and
  // PYQ score at or above the target. Still derived — never stored.
  function isTicked(ch: Chapter): boolean {
    return (
      ch.one_shot_done === 1 &&
      ch.notes_done === 1 &&
      ch.pyq_score !== null &&
      ch.pyq_score >= TARGET
    );
  }

  function numOrNull(input: HTMLInputElement): number | null {
    return input.value === "" ? null : Number(input.value);
  }

  // PYQ% is derived from the raw counts: (correct / total) * 100.
  // Null when total is 0 or empty (avoids divide-by-zero; chapter stays unticked).
  async function savePyq(ch: Chapter, correct: number | null, total: number | null) {
    const score =
      correct !== null && total !== null && total > 0
        ? (correct / total) * 100
        : null;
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
</script>

<main>
  <header>
    <h1>Chapters</h1>
    <button class="link" onclick={onSignOut}>Sign out</button>
  </header>

  {#if error}<p class="err">{error}</p>{/if}
  {#if loading}<p>Loading…</p>{:else}
    <section class="add-subject">
      <input placeholder="New subject name" bind:value={newSubjectName} />
      <input type="date" bind:value={newSubjectExam} title="Exam date (optional)" />
      <button onclick={addSubject}>Add subject</button>
    </section>

    {#if subjects.length === 0}
      <p class="hint">No subjects yet. Add one above.</p>
    {/if}

    {#each subjects as s (s.id)}
      <section class="subject">
        <div class="subject-head">
          <h2>{s.name}{#if s.exam_date} <span class="exam">— exam {s.exam_date}</span>{/if}</h2>
          <button class="link danger" onclick={() => removeSubject(s)}>Delete</button>
        </div>

        <ul class="chapters">
          {#each chaptersFor(s.id) as ch (ch.id)}
            <li class="chapter">
              <span class="tick" title={isTicked(ch) ? "Ticked" : "Not ticked"}>
                {isTicked(ch) ? "✓" : "○"}
              </span>
              <input
                class="name"
                value={ch.name}
                onblur={(e) => saveField(ch, "name", e.currentTarget.value)}
              />
              <input
                class="marks"
                type="number"
                placeholder="marks"
                value={ch.marks_weightage ?? ""}
                onchange={(e) => saveField(ch, "marks_weightage", numOrNull(e.currentTarget))}
              />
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
              <input
                class="pyq"
                type="number"
                placeholder="correct"
                min="0"
                value={ch.pyq_correct ?? ""}
                onchange={(e) => savePyq(ch, numOrNull(e.currentTarget), ch.pyq_total)}
              />
              <span class="sep">/</span>
              <input
                class="pyq"
                type="number"
                placeholder="total"
                min="0"
                value={ch.pyq_total ?? ""}
                onchange={(e) => savePyq(ch, ch.pyq_correct, numOrNull(e.currentTarget))}
              />
              <span class="pct" title="PYQ % = correct / total × 100">
                {ch.pyq_score !== null ? Math.round(ch.pyq_score) + "%" : "—"}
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
          <input
            placeholder="New chapter name"
            bind:value={newChapterName[s.id]}
            onkeydown={(e) => e.key === "Enter" && addChapter(s.id)}
          />
          <button onclick={() => addChapter(s.id)}>Add</button>
        </div>
        <details class="paste">
          <summary>Paste a list of chapters</summary>
          <textarea
            placeholder="One chapter per line (or comma-separated)"
            bind:value={pasteText[s.id]}
          ></textarea>
          <button onclick={() => addChaptersBulk(s.id)}>Add all</button>
        </details>
      </section>
    {/each}
  {/if}
</main>

<style>
  main {
    font-family: system-ui, sans-serif;
    max-width: 860px;
    margin: 1rem auto;
    padding: 0 1rem 3rem;
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .hint {
    color: #666;
  }
  .err {
    color: #b00020;
    white-space: pre-wrap;
  }
  .add-subject {
    display: flex;
    gap: 0.5rem;
    margin: 1rem 0;
    flex-wrap: wrap;
  }
  .add-subject input {
    padding: 0.45rem;
  }
  .subject {
    border: 1px solid #ddd;
    border-radius: 8px;
    padding: 0.75rem;
    margin: 0.75rem 0;
  }
  .subject-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .subject-head h2 {
    margin: 0;
    font-size: 1.1rem;
  }
  .exam {
    color: #666;
    font-weight: normal;
    font-size: 0.9rem;
  }
  .chapters {
    list-style: none;
    padding: 0;
    margin: 0.5rem 0;
  }
  .chapter {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.3rem 0;
    flex-wrap: wrap;
  }
  .tick {
    width: 1.2rem;
    text-align: center;
    color: #157f3d;
  }
  .chapter .name {
    flex: 1 1 160px;
    min-width: 120px;
  }
  .chapter .marks,
  .chapter .pyq {
    width: 5rem;
  }
  .sep {
    color: #666;
  }
  .pct {
    min-width: 3rem;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .chapter input,
  .chapter select {
    padding: 0.3rem;
  }
  .check {
    display: flex;
    align-items: center;
    gap: 0.2rem;
    font-size: 0.85rem;
    white-space: nowrap;
  }
  .add-chapter {
    display: flex;
    gap: 0.5rem;
    margin-top: 0.5rem;
  }
  .add-chapter input {
    flex: 1;
    padding: 0.4rem;
  }
  .paste {
    margin-top: 0.5rem;
  }
  .paste textarea {
    width: 100%;
    box-sizing: border-box;
    min-height: 80px;
    margin: 0.4rem 0;
  }
  button {
    padding: 0.4rem 0.7rem;
    cursor: pointer;
  }
  .link {
    background: none;
    border: none;
    color: #06c;
    cursor: pointer;
    padding: 0.2rem;
  }
  .danger {
    color: #b00020;
  }
</style>
