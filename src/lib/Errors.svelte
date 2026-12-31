<script lang="ts">
  import {
    listErrors,
    listChapters,
    listSubjects,
    createError,
    deleteError,
  } from "./db";
  import { fileToCompressedDataUrl } from "./image";
  import type { Chapter, ErrorRow, Subject } from "./types";

  let { userId }: { userId: string } = $props();

  let errors = $state<ErrorRow[]>([]);
  let chapters = $state<Chapter[]>([]);
  let subjects = $state<Subject[]>([]);
  let loading = $state(true);
  let error = $state("");

  // New-error form. Correct method is a PHOTO (compressed to a data URL),
  // not free text — a worked solution is pictures of working.
  let qQuestion = $state("");
  let qChapter = $state("");
  let qWhy = $state("");
  let qMethodImage = $state<string | null>(null);

  // List filter.
  let filterChapter = $state("");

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

  function chapterName(id: string | null): string {
    if (!id) return "";
    return chapters.find((c) => c.id === id)?.name ?? "";
  }

  const visible = $derived(
    filterChapter ? errors.filter((e) => e.chapter_id === filterChapter) : errors,
  );

  // Subject-wise grouping: each error lands under its chapter's subject so
  // subjects don't jumble into one list. Errors with no chapter (or a deleted
  // chapter) go to a trailing "No chapter" group so nothing is lost.
  function groupedErrors(): { subject: Subject | null; items: ErrorRow[] }[] {
    const bySubject = new Map<string, ErrorRow[]>();
    const unlinked: ErrorRow[] = [];
    for (const er of visible) {
      const ch = er.chapter_id
        ? chapters.find((c) => c.id === er.chapter_id)
        : undefined;
      if (ch) {
        const list = bySubject.get(ch.subject_id);
        if (list) list.push(er);
        else bySubject.set(ch.subject_id, [er]);
      } else {
        unlinked.push(er);
      }
    }
    const out: { subject: Subject | null; items: ErrorRow[] }[] = [];
    for (const s of subjects) {
      const items = bySubject.get(s.id);
      if (items && items.length > 0) out.push({ subject: s, items });
    }
    if (unlinked.length > 0) out.push({ subject: null, items: unlinked });
    return out;
  }

  async function onMethodFile(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ""; // allow re-picking the same file
    if (!file) return;
    error = "";
    try {
      const dataUrl = await fileToCompressedDataUrl(file);
      if (dataUrl.length > 3_500_000) {
        error = "That image is still too large after compression — try a smaller photo.";
        return;
      }
      qMethodImage = dataUrl;
    } catch {
      error = "Could not read that image. Try a JPEG or PNG.";
    }
  }

  async function addError() {
    const question = qQuestion.trim();
    if (!question) return;
    error = "";
    try {
      await createError(userId, {
        chapter_id: qChapter || null,
        question,
        why_wrong: qWhy.trim() || null,
        correct_method_image: qMethodImage,
      });
      qQuestion = "";
      qWhy = "";
      qMethodImage = null;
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
      <label class="field">
        <span class="field-label">Question</span>
        <textarea bind:value={qQuestion}></textarea>
      </label>
      <label class="field">
        <span class="field-label">Chapter (optional)</span>
        <select bind:value={qChapter}>
          <option value="">— none —</option>
          {#each chapters as c (c.id)}
            <option value={c.id}>{c.name}</option>
          {/each}
        </select>
      </label>
      <label class="field">
        <span class="field-label">Why wrong</span>
        <textarea bind:value={qWhy}></textarea>
      </label>
      <div class="field">
        <span class="field-label">Correct method (photo)</span>
        <div class="upload-row">
          <input
            type="file"
            id="method-img"
            accept="image/*"
            hidden
            onchange={onMethodFile}
          />
          <label for="method-img" class="upload-btn">Choose image…</label>
          {#if qMethodImage}
            <img class="thumb" src={qMethodImage} alt="Correct method preview" />
            <button
              type="button"
              class="link danger"
              onclick={() => (qMethodImage = null)}>Remove</button
            >
          {/if}
        </div>
      </div>
      <button class="primary" type="submit" disabled={!qQuestion.trim()}>Add error</button>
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
        {#each groupedErrors() as g (g.subject?.id ?? "unlinked")}
          <section class="group">
            <h2>{g.subject ? g.subject.name : "No chapter"}</h2>
            <ul class="list">
              {#each g.items as er (er.id)}
                <li>
                  <div class="q">{er.question}</div>
                  {#if er.chapter_id}
                    <div class="subj">{chapterName(er.chapter_id)}</div>
                  {/if}
                  {#if er.why_wrong}
                    <div class="det"><span class="label">Why wrong</span> {er.why_wrong}</div>
                  {/if}
                  {#if er.correct_method_image}
                    <img
                      class="method-img"
                      src={er.correct_method_image}
                      alt="Correct method"
                      loading="lazy"
                    />
                  {:else if er.correct_method}
                    <div class="det"><span class="label">Correct method</span> {er.correct_method}</div>
                  {/if}
                  <button class="link danger" onclick={() => removeError(er)}>Delete</button>
                </li>
              {/each}
            </ul>
          </section>
        {/each}
      {/if}
    {/if}
  {/if}
</main>

<style>
  .add {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    background: var(--surface);
    border: var(--border) solid var(--ink);
    border-radius: var(--radius);
    box-shadow: 4px 4px 0 var(--shadow);
    padding: 0.85rem 1rem;
    margin-bottom: 1.25rem;
  }
  .add textarea {
    width: 100%;
    min-height: 2.4rem;
    resize: vertical;
  }
  .add select {
    width: 100%;
  }
  .upload-row {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    flex-wrap: wrap;
  }
  /* Mirrors the button language without being a submit. */
  .upload-btn {
    display: inline-block;
    font: inherit;
    font-weight: 700;
    color: var(--ink);
    background: var(--surface);
    border: var(--border) solid var(--ink);
    border-radius: var(--radius);
    padding: 0.45rem 0.85rem;
    cursor: pointer;
    box-shadow: 3px 3px 0 var(--shadow);
  }
  .upload-btn:active {
    transform: translate(2px, 2px);
    box-shadow: 1px 1px 0 var(--shadow);
  }
  .thumb {
    max-height: 4.5rem;
    border: 2px solid var(--ink);
    border-radius: var(--radius);
  }
  .filter {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin: 0.75rem 0;
    font-size: 0.9rem;
    font-weight: 600;
    color: var(--muted);
  }
  .group h2 {
    margin: 1.1rem 0 0.15rem;
  }
  .list {
    list-style: none;
    padding: 0;
    margin: 0.5rem 0;
  }
  .list li {
    background: var(--surface);
    border: var(--border) solid var(--ink);
    border-radius: var(--radius);
    box-shadow: 3px 3px 0 var(--shadow);
    padding: 0.7rem 0.85rem;
    margin: 0.75rem 0;
  }
  .q {
    font-weight: 700;
  }
  .subj {
    color: var(--muted);
    font-size: 0.85rem;
    margin: 0.15rem 0 0.35rem;
  }
  .det {
    font-size: 0.9rem;
    margin: 0.2rem 0;
  }
  .det .label {
    color: var(--muted);
    font-weight: 600;
  }
  .method-img {
    display: block;
    max-width: 260px;
    max-height: 260px;
    border: 2px solid var(--ink);
    border-radius: var(--radius);
    margin: 0.3rem 0;
  }
</style>