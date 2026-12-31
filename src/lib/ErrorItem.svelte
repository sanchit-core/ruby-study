<script lang="ts">
  import { deleteError } from "./db";
  import type { ErrorRow } from "./types";

  let { er, onDeleted }: { er: ErrorRow; onDeleted: () => Promise<void> } = $props();

  let failed = $state("");

  async function remove() {
    if (!confirm("Delete this error?")) return;
    failed = "";
    try {
      await deleteError(er.id);
      await onDeleted();
    } catch (e) {
      failed = e instanceof Error ? e.message : String(e);
    }
  }
</script>

<li>
  {#if failed}
    <p class="err">{failed}</p>
  {/if}
  <div class="q">{er.question}</div>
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
  <button class="link danger" onclick={remove}>Delete</button>
</li>

<style>
  li {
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