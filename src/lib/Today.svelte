<script lang="ts">
  import { listSubjects, listChapters, getTargetScore } from "./db";
  import { nextExamDate, daysUntil, compareForStudy, isTicked } from "./derive";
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
            <span class="tick" aria-hidden="true">○</span>
            <span class="q-name">{c.name}</span>
            <span class="q-subject">{subjectName(c.subject_id)}</span>
            {#if c.strength === "weak"}
              <span class="badge weak">weak</span>
            {/if}
            {#if c.marks_weightage !== null}
              <span class="q-meta">{c.marks_weightage} marks</span>
            {/if}
            {#if c.pyq_score !== null}
              <span class="q-meta">PYQ {Math.round(c.pyq_score)}%</span>
            {/if}
          </li>
        {/each}
      </ul>
    {/if}
  {/if}
</main>

<style>
  h1 {
    font-size: 1.4rem;
    margin: 0 0 0.5rem;
  }
  h2 {
    font-size: 1.05rem;
    margin: 1.2rem 0 0.4rem;
  }
  .next-exam {
    margin: 0.4rem 0;
  }
  .queue {
    list-style: none;
    padding: 0;
    margin: 0.4rem 0;
  }
  .queue li {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.45rem 0;
    border-bottom: 1px solid var(--border);
    flex-wrap: wrap;
  }
  .tick {
    color: var(--muted);
    width: 1.2rem;
    text-align: center;
  }
  .q-name {
    font-weight: 600;
  }
  .q-subject {
    color: var(--muted);
    font-size: 0.9rem;
  }
  .q-meta {
    color: var(--muted);
    font-size: 0.85rem;
    font-variant-numeric: tabular-nums;
  }
  .badge {
    font-size: 0.75rem;
    border: 1px solid var(--border);
    border-radius: 999px;
    padding: 0.05rem 0.5rem;
  }
  .badge.weak {
    color: var(--red);
    border-color: var(--red);
  }
</style>