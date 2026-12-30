<script lang="ts">
  import { listErrors, listChapters, createError, deleteError } from "./db";
  import type { Chapter, ErrorRow } from "./types";

  let { userId }: { userId: string } = $props();

  let errors = $state<ErrorRow[]>([]);
  let chapters = $state<Chapter[]>([]);
  let loading = $state(true);
  let error = $state("");

  // New-error form.
  let qQuestion = $state("");
  let qChapter = $state("");
  let qWhy = $state("");
  let qMethod = $state("");

  // List filter.
  let filterChapter = $state("");

  async function load() {
    error = "";
    try {
      const [e, c] = await Promise.all([listErrors(userId), listChapters(userId)]);
      errors = e;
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

  function chapterName(id: string | null): string {
    if (!id) return "";
    return chapters.find((c) => c.id === id)?.name ?? "";
  }

  const visible = $derived(
    filterChapter ? errors.filter((e) => e.chapter_id === filterChapter) : errors,
  );

  async function addError() {
    const question = qQuestion.trim();
    if (!question) return;
    error = "";
    try {
      await createError(userId, {
        chapter_id: qChapter || null,
        question,
        why_wrong: qWhy.trim() || null,
        correct_method: qMethod.trim() || null,
      });
      qQuestion = "";
      qWhy = "";
      qMethod = "";
      await load();
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  }

  async function removeError(er: ErrorRow) {
    if (!confirm("Delete this error?")) return;
    try {
      await deleteError(er.id);
      await load();
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  }
</script>

<main class="container">
  <h1>Errors</h1>

  {#if error}
    <p class="err">{error}</p>
  {/if}

  {#if loading}
    <p class="hint">Loading…</p>
  {:else}
    <form
      class="add"
      onsubmit={(e) => {
        e.preventDefault();
        addError();
      }}
    >
      <textarea placeholder="Question — what went wrong?" bind:value={qQuestion}></textarea>
      <div class="add-row">
        <select bind:value={qChapter} aria-label="Chapter (optional)">
          <option value="">— no chapter —</option>
          {#each chapters as c (c.id)}
            <option value={c.id}>{c.name}</option>
          {/each}
        </select>
        <button type="submit" disabled={!qQuestion.trim()}>Add error</button>
      </div>
      <textarea placeholder="Why was it wrong?" bind:value={qWhy}></textarea>
      <textarea placeholder="Correct method" bind:value={qMethod}></textarea>
    </form>

    {#if errors.length === 0}
      <p class="hint">No errors logged yet.</p>
    {:else}
      <label class="filter">
        Filter by chapter
        <select bind:value={filterChapter}>
          <option value="">All chapters</option>
          {#each chapters as c (c.id)}
            <option value={c.id}>{c.name}</option>
          {/each}
        </select>
      </label>

      {#if visible.length === 0}
        <p class="hint">No errors for this chapter.</p>
      {:else}
        <ul class="list">
          {#each visible as er (er.id)}
            <li>
              <div class="q">{er.question}</div>
              {#if er.chapter_id}
                <div class="subj">{chapterName(er.chapter_id)}</div>
              {/if}
              {#if er.why_wrong}
                <div class="field"><span class="label">Why wrong</span> {er.why_wrong}</div>
              {/if}
              {#if er.correct_method}
                <div class="field"><span class="label">Correct method</span> {er.correct_method}</div>
              {/if}
              <button class="link danger" onclick={() => removeError(er)}>Delete</button>
            </li>
          {/each}
        </ul>
      {/if}
    {/if}
  {/if}
</main>

<style>
  h1 {
    font-size: 1.4rem;
    margin: 0 0 0.75rem;
  }
  .add {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 0.75rem;
    margin-bottom: 1rem;
  }
  .add textarea {
    width: 100%;
    box-sizing: border-box;
    min-height: 2.4rem;
    padding: 0.45rem;
    font: inherit;
    resize: vertical;
  }
  .add-row {
    display: flex;
    gap: 0.5rem;
    align-items: center;
  }
  .add-row select {
    flex: 1;
    padding: 0.4rem;
  }
  .filter {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin: 0.5rem 0;
    font-size: 0.9rem;
    color: var(--muted);
  }
  .filter select {
    padding: 0.3rem;
  }
  .list {
    list-style: none;
    padding: 0;
    margin: 0.5rem 0;
  }
  .list li {
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 0.6rem 0.75rem;
    margin: 0.5rem 0;
  }
  .q {
    font-weight: 600;
  }
  .subj {
    color: var(--muted);
    font-size: 0.85rem;
    margin: 0.1rem 0 0.3rem;
  }
  .field {
    font-size: 0.9rem;
    margin: 0.15rem 0;
  }
  .field .label {
    color: var(--muted);
  }
</style>