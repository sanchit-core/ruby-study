<script lang="ts">
  import { createError } from "./db";
  import { fileToCompressedDataUrl } from "./image";

  // Add-error form, used on the chapter error pages and the "No chapter"
  // page. The chapter is fixed by the page you're on (chapterId), so there's
  // no chapter picker here. Correct method is a PHOTO, compressed before it
  // touches the database.
  let {
    userId,
    chapterId,
    onAdded,
  }: {
    userId: string;
    chapterId: string | null;
    onAdded: () => Promise<void>;
  } = $props();

  let question = $state("");
  let why = $state("");
  let methodImage = $state<string | null>(null);
  let error = $state("");
  let busy = $state(false);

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
      methodImage = dataUrl;
    } catch {
      error = "Could not read that image. Try a JPEG or PNG.";
    }
  }

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    const q = question.trim();
    if (!q || busy) return;
    busy = true;
    error = "";
    try {
      await createError(userId, {
        chapter_id: chapterId,
        question: q,
        why_wrong: why.trim() || null,
        correct_method_image: methodImage,
      });
      question = "";
      why = "";
      methodImage = null;
      await onAdded();
    } catch (err) {
      error = err instanceof Error ? err.message : String(err);
    } finally {
      busy = false;
    }
  }
</script>

<form class="add" onsubmit={submit}>
  {#if error}
    <p class="err">{error}</p>
  {/if}
  <label class="field">
    <span class="field-label">Question</span>
    <textarea bind:value={question}></textarea>
  </label>
  <label class="field">
    <span class="field-label">Why wrong</span>
    <textarea bind:value={why}></textarea>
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
      {#if methodImage}
        <img class="thumb" src={methodImage} alt="Correct method preview" />
        <button
          type="button"
          class="link danger"
          onclick={() => (methodImage = null)}>Remove</button
        >
      {/if}
    </div>
  </div>
  <button class="primary" type="submit" disabled={busy || !question.trim()}>
    {busy ? "Adding…" : "Add error"}
  </button>
</form>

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
    margin: 0.75rem 0;
  }
  .add textarea {
    width: 100%;
    min-height: 2.4rem;
    resize: vertical;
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
</style>