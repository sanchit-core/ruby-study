<script lang="ts">
  import {
    listSubjects,
    listChapters,
    getTargetScore,
    updateChapter,
    type ChapterInput,
  } from "./db";
  import {
    nextExamDate,
    daysUntil,
    compareForStudy,
    isTicked,
    pyqPercent,
  } from "./derive";
  import type { Chapter, Subject } from "./types";

  let { userId }: { userId: string } = $props();

  let subjects = $state<Subject[]>([]);
  let chapters = $state<Chapter[]>([]);
  let target = $state(60);
  let loading = $state(true);
  let error = $state("");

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

  function subjectName(id: string): string {
    return subjects.find((s) => s.id === id)?.name ?? "";
  }

  const nextExam = $derived(nextExamDate(subjects));
  const daysLeft = $derived(nextExam !== null ? daysUntil(nextExam) : null);
  const nextExamSubject = $derived(
    subjects.find((s) => s.exam_date === nextExam)?.name ?? "",
  );

  // What to study next: not-ticked first, then weak/unstarted, then higher marks.
  const queue = $derived(
    chapters
      .filter((c) => !isTicked(c, target))
      .sort((a, b) => compareForStudy(a, b, target)),
  );
  const doneCount = $derived(chapters.filter((c) => isTicked(c, target)).length);

  // Marking a chapter done happens right here — same rules as Chapters, so the
  // derived tick stays consistent no matter which screen you use.
  function numOrNull(input: HTMLInputElement): number | null {
    return input.value === "" ? null : Number(input.value);
  }

  async function saveField(ch: Chapter, field: keyof ChapterInput, value: unknown) {
    try {
      await updateChapter(ch.id, { [field]: value } as ChapterInput);
      await load();
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  }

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
</script>

<main class="container">
  <h1>Today</h1>

  {#if error}
    <p class="err">{error}</p>
  {:else if loading}
    <p class="hint">Loading…</p>
  {:else if chapters.length === 0}
    <p class="hint">Nothing to study yet. Add your subjects and chapters in the Chapters tab.</p>
  {:else}
    <p class="next-exam">
      {#if nextExam}
        Next exam: {nextExamSubject} — {nextExam}
        {#if daysLeft !== null}
          · {daysLeft} {daysLeft === 1 ? "day" : "days"} left
        {/if}
      {:else}
        No upcoming exam date. Add one to a subject in Chapters.
      {/if}
    </p>

    <p class="hint">{doneCount} of {chapters.length} chapters ticked.</p>

    <h2>Study next</h2>
    {#if queue.length === 0}
      <p class="ok">All chapters ticked.</p>
    {:else}
      <ul class="queue">
        {#each queue as c (c.id)}
          <li>
            <div class="q-head">
              <span class="tick" title={isTicked(c, target) ? "Ticked" : "Not ticked"}>
                {isTicked(c, target) ? "✓" : "○"}
              </span>
              <span class="q-name">{c.name}</span>
              <span class="q-subject">{subjectName(c.subject_id)}</span>
              {#if c.strength === "weak"}
                <span class="badge weak">weak</span>
              {/if}
              {#if c.marks_weightage !== null}
                <span class="q-meta">{c.marks_weightage} marks</span>
              {/if}
            </div>
            <div class="q-controls">
              <span class="field">
                <span class="field-label">Done</span>
                <span class="check-row">
                  <label class="check">
                    <input
                      type="checkbox"
                      checked={c.one_shot_done === 1}
                      onchange={(e) => saveField(c, "one_shot_done", e.currentTarget.checked)}
                    />
                    1-shot
                  </label>
                  <label class="check">
                    <input
                      type="checkbox"
                      checked={c.notes_done === 1}
                      onchange={(e) => saveField(c, "notes_done", e.currentTarget.checked)}
                    />
                    notes
                  </label>
                </span>
              </span>
              <span class="field">
                <span class="field-label">PYQ correct / total</span>
                <span class="pyq-inline">
                  <input
                    class="pyq"
                    type="number"
                    aria-label="PYQ correct"
                    min="0"
                    value={c.pyq_correct ?? ""}
                    onchange={(e) => savePyq(c, numOrNull(e.currentTarget), c.pyq_total)}
                  />
                  <span class="sep">/</span>
                  <input
                    class="pyq"
                    type="number"
                    aria-label="PYQ total"
                    min="0"
                    value={c.pyq_total ?? ""}
                    onchange={(e) => savePyq(c, c.pyq_correct, numOrNull(e.currentTarget))}
                  />
                  <span class="pct" title="PYQ % = correct / total × 100">
                    {c.pyq_score !== null ? Math.round(c.pyq_score) + "%" : "—"}
                  </span>
                </span>
              </span>
            </div>
          </li>
        {/each}
      </ul>
    {/if}
  {/if}
</main>

<style>
  .next-exam {
    margin: 0.4rem 0;
    font-weight: 600;
  }
  .queue {
    list-style: none;
    padding: 0;
    margin: 0.4rem 0;
  }
  .queue li {
    padding: 0.5rem 0;
    border-bottom: 2px solid var(--ink);
  }
  .queue li:last-child {
    border-bottom: none;
  }
  .q-head {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
  }
  .q-controls {
    display: flex;
    /* stretch (not flex-end): both labelled columns fill the row height, and
       space-between inside each puts every label on ONE line and every control
       on the line below — regardless of the columns' content heights. */
    gap: 0.9rem;
    flex-wrap: wrap;
    margin-top: 0.25rem;
  }
  .q-controls > .field {
    justify-content: space-between;
  }
  .check-row {
    display: flex;
    align-items: center;
    gap: 1rem;
  }
  .tick {
    color: var(--muted);
    width: 1.6rem;
    font-size: 1.4rem; /* the done-marker reads at a glance — lead size */
    text-align: center;
    font-weight: 700;
  }
  .q-name {
    font-size: 1.15rem; /* the chapter is the point of the row — lead with it */
    font-weight: 700;
  }
  /* Subject = filled teal chip: teal TEXT on the ground fails AA (1.75:1),
     so like the nav it's always a fill — black on teal, ink border. */
  .q-subject {
    display: inline-block;
    background: var(--highlight);
    color: var(--on-highlight);
    border: 2px solid var(--ink);
    border-radius: 999px;
    padding: 0.02rem 0.55rem;
    font-size: 0.8rem;
    font-weight: 700;
    white-space: nowrap;
  }
  .q-meta {
    color: var(--muted);
    font-size: 0.85rem;
    font-variant-numeric: tabular-nums;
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
  .pyq {
    width: 4.5rem;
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
  .badge.weak {
    color: var(--warn);
  }
</style>