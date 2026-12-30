<script lang="ts">
  import {
    getSetting,
    setSetting,
    getTargetScore,
    DEFAULT_TARGET,
    listSubjects,
    listChapters,
    listErrors,
    listSettings,
  } from "./db";
  import { runSync } from "./sync";

  let { userId }: { userId: string } = $props();

  let board = $state("");
  let target = $state(String(DEFAULT_TARGET));
  let loading = $state(true);
  let error = $state("");
  let status = $state("");
  let lastSync = $state<string | null>(null);
  let syncing = $state(false);

  async function load() {
    error = "";
    try {
      const [b, t, ls] = await Promise.all([
        getSetting(userId, "board"),
        getTargetScore(userId),
        getSetting(userId, "last_sync_at"),
      ]);
      board = b ?? "";
      target = String(t);
      lastSync = ls;
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    } finally {
      loading = false;
    }
  }

  $effect(() => {
    load();
  });

  async function saveSettings() {
    error = "";
    status = "";
    const t = Number(target);
    if (!Number.isFinite(t) || t <= 0 || t > 100) {
      error = "Target score must be a number from 1 to 100.";
      return;
    }
    try {
      await setSetting(userId, "board", board.trim() || null);
      await setSetting(userId, "target_score", String(t));
      status = "Saved.";
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  }

  async function syncNow() {
    error = "";
    status = "";
    syncing = true;
    try {
      const r = await runSync(userId);
      lastSync = await getSetting(userId, "last_sync_at");
      status = r
        ? `Synced — pushed ${r.pushed}, pulled ${r.pulled}.`
        : "A sync is already running.";
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    } finally {
      syncing = false;
    }
  }

  async function exportData() {
    error = "";
    status = "";
    try {
      const [subjects, chapters, errors, settings] = await Promise.all([
        listSubjects(userId),
        listChapters(userId),
        listErrors(userId),
        listSettings(userId),
      ]);
      const payload = {
        exported_at: new Date().toISOString(),
        subjects,
        chapters,
        errors,
        settings,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ruby-study-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      status = "Exported.";
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  }
</script>

<main class="container">
  <h1>Settings</h1>

  {#if error}
    <p class="err">{error}</p>
  {/if}
  {#if status}
    <p class="ok">{status}</p>
  {/if}

  {#if loading}
    <p class="hint">Loading…</p>
  {:else}
    <section class="card">
      <h2>Study</h2>
      <label class="field">
        Board
        <input type="text" placeholder="Optional" bind:value={board} />
      </label>
      <label class="field">
        Target PYQ score %
        <input type="number" min="1" max="100" bind:value={target} />
      </label>
      <p class="hint">
        A chapter ticks when its PYQ % reaches this target and the one-shot and
        notes are done.
      </p>
      <button onclick={saveSettings}>Save</button>
    </section>

    <section class="card">
      <h2>Sync</h2>
      <p class="hint">Last sync: {lastSync ?? "never"}</p>
      <button onclick={syncNow} disabled={syncing}>
        {syncing ? "Syncing…" : "Sync now"}
      </button>
    </section>

    <section class="card">
      <h2>Data</h2>
      <p class="hint">Download all of your data as a JSON file.</p>
      <button onclick={exportData}>Export all data as JSON</button>
    </section>
  {/if}
</main>

<style>
  h1 {
    font-size: 1.4rem;
    margin: 0 0 0.75rem;
  }
  h2 {
    font-size: 1.05rem;
    margin: 0 0 0.5rem;
  }
  .card {
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 0.75rem;
    margin: 0.75rem 0;
  }
  .field {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    margin: 0.5rem 0;
  }
  .field input {
    padding: 0.45rem;
    max-width: 22rem;
  }
</style>