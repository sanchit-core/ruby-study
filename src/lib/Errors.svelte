<script lang="ts">
  import { listErrors, listChapters, listSubjects } from "./db";
  import ErrorForm from "./ErrorForm.svelte";
  import ErrorItem from "./ErrorItem.svelte";
  import type { Chapter, ErrorRow, Subject } from "./types";

  let { userId }: { userId: string } = $props();

  let errors = $state<ErrorRow[]>([]);
  let chapters = $state<Chapter[]>([]);
  let subjects = $state<Subject[]>([]);
  let loading = $state(true);
  let error = $state("");

  // Master-detail like the Chapters page: subject list → the subject's
  // chapters → that chapter's own error page. NO_CHAPTER is the pseudo-entry
  // for errors not tied to a chapter (errors whose chapter was deleted also
  // land there, so nothing is ever orphaned out of sight).
  const NO_CHAPTER = "__none__";
  let openSubjectId = $state<string | null>(null);
  let openChapterId = $state<string | null>(null);

  const openSubject = $derived(
    openSubjectId && openSubjectId !== NO_CHAPTER
      ? (subjects.find((s) => s.id === openSubjectId) ?? null)
      : null,
  );
  const isOpenNoChapter = $derived(openSubjectId === NO_CHAPTER);
  const openChapter = $derived(
    openChapterId ? (chapters.find((c) => c.id === openChapterId) ?? null) : null,
  );

  async function load() {
    error = "";
    try {
      const [e, c, s] = await Promise.all([
        listErrors(userId),
        listChapters(userId),
        listSubjects(userId),
      ]);
      errors = e;
      chapters = c;
      subjects = s;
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

  function errorsForChapter(chapterId: string): ErrorRow[] {
    return errors.filter((e) => e.chapter_id === chapterId);
  }

  const unlinked = $derived(
    errors.filter(
      (e) => !e.chapter_id || !chapters.some((c) => c.id === e.chapter_id),
    ),
  );

  function subjectErrorCount(subjectId: string): number {
    const ids = new Set(chaptersFor(subjectId).map((c) => c.id));
    return errors.filter((e) => e.chapter_id !== null && ids.has(e.chapter_id))
      .length;
  }

  function countText(n: number): string {
    return `${n} ${n === 1 ? "error" : "errors"}`;
  }
</script>

<main class="container">
  <h1>Errors</h1>

  {#if error}
    <p class="err">{error}</p>
  {/if}

  {#if loading}
    <p class="hint">Loading…</p>
  {:else if openChapter}
    <button class="link back" onclick={() => (openChapterId = null)}>
      ← {subjects.find((s) => s.id === openChapter.subject_id)?.name ??
        "All errors"}
    </button>
    <div class="head">
      <h2>{openChapter.name}</h2>
      <span class="count mono">{countText(errorsForChapter(openChapter.id).length)}</span>
    </div>
    {#if errorsForChapter(openChapter.id).length > 0}
      <ul class="plain">
        {#each errorsForChapter(openChapter.id) as er (er.id)}
          <ErrorItem {er} onDeleted={load} />
        {/each}
      </ul>
    {:else}
      <p class="hint">No errors logged for this chapter yet.</p>
    {/if}
    {#key openChapter.id}
      <ErrorForm userId={userId} chapterId={openChapter.id} onAdded={load} />
    {/key}
  {:else if isOpenNoChapter}
    <button class="link back" onclick={() => (openSubjectId = null)}>← All errors</button>
    <section class="page">
      <div class="head">
        <h2>No chapter</h2>
        <span class="count mono">{countText(unlinked.length)}</span>
      </div>
      <p class="hint">
        Errors not tied to a chapter. File subjects and chapters in the Chapters
        tab to sort errors under them.
      </p>
      {#if unlinked.length > 0}
        <ul class="plain">
          {#each unlinked as er (er.id)}
            <ErrorItem {er} onDeleted={load} />
          {/each}
        </ul>
      {/if}
      <ErrorForm userId={userId} chapterId={null} onAdded={load} />
    </section>
  {:else if openSubject}
    <button class="link back" onclick={() => (openSubjectId = null)}>← All errors</button>
    <section class="page">
      <div class="head">
        <h2>{openSubject.name}</h2>
        <span class="count mono">
          {countText(subjectErrorCount(openSubject.id))}
        </span>
      </div>
      {#if chaptersFor(openSubject.id).length === 0}
        <p class="hint">No chapters in this subject yet.</p>
      {:else}
        <ul class="ch-list">
          {#each chaptersFor(openSubject.id) as ch (ch.id)}
            <li>
              <button class="ch-row" onclick={() => (openChapterId = ch.id)}>
                <span class="ch-name">{ch.name}</span>
                <span class="e-count mono">
                  {countText(errorsForChapter(ch.id).length)}
                </span>
              </button>
            </li>
          {/each}
        </ul>
      {/if}
    </section>
  {:else}
    <p class="hint">
      Errors are filed under their subject and chapter — pick one below, or use
      "No chapter" for errors not tied to a chapter.
    </p>
    <ul class="subject-list">
      {#each subjects as s (s.id)}
        <li>
          <button class="entry" onclick={() => (openSubjectId = s.id)}>
            <span class="e-name">{s.name}</span>
            <span class="e-count mono">{countText(subjectErrorCount(s.id))}</span>
          </button>
        </li>
      {/each}
      <li>
        <button class="entry" onclick={() => (openSubjectId = NO_CHAPTER)}>
          <span class="e-name">No chapter</span>
          <span class="e-count mono">{countText(unlinked.length)}</span>
        </button>
      </li>
    </ul>
  {/if}
</main>

<style>
  .back {
    margin: 0.25rem 0 0.75rem;
  }
  .head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.5rem;
    margin: 0.25rem 0 0.5rem;
  }
  .head h2 {
    margin: 0;
  }
  .count {
    color: var(--muted);
    font-size: 0.9rem;
  }
  /* Level 1: top-level entry cards (subjects + "No chapter"). */
  .subject-list {
    list-style: none;
    padding: 0;
    margin: 0.75rem 0;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }
  .entry {
    display: flex;
    align-items: baseline;
    gap: 0.75rem;
    width: 100%;
    text-align: left;
    padding: 0.85rem 1rem;
    background: var(--surface);
  }
  .e-name {
    font-weight: 700;
    font-size: 1.05rem;
  }
  .e-count {
    margin-left: auto;
    color: var(--muted);
    font-size: 0.9rem;
  }
  /* Level 2: card section, plain chapter rows inside (no nested cards). */
  .page {
    background: var(--surface);
    border: var(--border) solid var(--ink);
    border-radius: var(--radius);
    box-shadow: 4px 4px 0 var(--shadow);
    padding: 0.85rem 1rem;
    margin: 0.5rem 0 1rem;
  }
  .page .head {
    margin-top: 0;
  }
  .ch-list {
    list-style: none;
    padding: 0;
    margin: 0.4rem 0 0;
  }
  .ch-row {
    display: flex;
    align-items: baseline;
    gap: 0.75rem;
    width: 100%;
    text-align: left;
    background: none;
    border: none;
    border-bottom: 2px solid var(--ink);
    box-shadow: none;
    border-radius: 0;
    padding: 0.55rem 0.25rem;
    font: inherit;
    font-weight: 600;
    color: var(--ink);
    cursor: pointer;
  }
  .ch-list li:last-child .ch-row {
    border-bottom: none;
  }
  @media (hover: hover) {
    .ch-row:hover .ch-name {
      text-decoration: underline;
      text-underline-offset: 3px;
    }
  }
  .ch-name {
    font-weight: 700;
  }
  /* Level 3 / No-chapter: error item cards live in a plain list. */
  .plain {
    list-style: none;
    padding: 0;
    margin: 0;
  }
</style>