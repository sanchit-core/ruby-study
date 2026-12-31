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
  import { runSync, onSyncDone, getLastSyncDoneAt } from "./sync";
  import { getPref, setPref, type ThemePref } from "./theme";

  let { userId }: { userId: string } = $props();

  let board = $state("");
  let target = $state(String(DEFAULT_TARGET));
  let loading = $state(true);
  let error = $state("");
  let status = $state("");
  let lastSync = $state<string | null>(null);
  // When this device last completed a sync (moves on every sync, even no-ops).
  let lastSyncDone = $state<string | null>(getLastSyncDoneAt());
  let syncing = $state(false);
  let themePref = $state<ThemePref>("system");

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
      themePref = getPref();
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    } finally {
      loading = false;
    }
  }

  $effect(() => {
    load();
  });

  // Two honest times: when this device last completed a sync (client event),
  // and the server-confirmed data cursor (newest server_updated_at synced
  // here — doesn't move when a sync has nothing to push/pull). Both refresh
  // after EVERY completed sync, including App.svelte's background ones.
  $effect(() => {
    const uid = userId;
    const unsub = onSyncDone(() => {
      lastSyncDone = getLastSyncDoneAt();
      getSetting(uid, "last_sync_at").then((v) => {
        lastSync = v;
      });
    });
    return unsub;
  });

  // Human-readable: relative when recent, absolute date/time otherwise.
  function humanSync(iso: string | null): string {
    if (!iso) return "never";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "unknown";
    const mins = Math.round((Date.now() - d.getTime()) / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins} min ago`;
    const hours = Math.round(mins / 60);
    if (hours < 48) return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
    return d.toLocaleString();
  }

  function setTheme(pref: ThemePref) {
    setPref(pref);
    themePref = pref;
  }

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
        <span class="field-label">Board</span>
        <input type="text" placeholder="Optional" bind:value={board} />
      </label>
      <label class="field">
        <span class="field-label">Target PYQ score %</span>
        <input type="number" min="1" max="100" bind:value={target} />
      </label>
      <p class="hint">
        A chapter ticks when its PYQ % reaches this target and the one-shot and
        notes are done.
      </p>
      <button class="primary" onclick={saveSettings}>Save</button>
    </section>

    <section class="card">
      <h2>Appearance</h2>
      <p class="hint">How Ruby-Study looks. "System" follows your device theme.</p>
      <div class="segmented">
        <button
          class={themePref === "light" ? "seg on" : "seg"}
          onclick={() => setTheme("light")}>Light</button
        >
        <button
          class={themePref === "dark" ? "seg on" : "seg"}
          onclick={() => setTheme("dark")}>Dark</button
        >
        <button
          class={themePref === "system" ? "seg on" : "seg"}
          onclick={() => setTheme("system")}>System</button
        >
      </div>
    </section>

    <section class="card">
      <h2>Sync</h2>
      <p class="hint">
        Last sync: <strong>{humanSync(lastSyncDone)}</strong> (this device)
        <br />
        Data current as of:
        <strong title={lastSync ?? undefined}>{humanSync(lastSync)}</strong>
        (server-confirmed)
      </p>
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
  .field {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    margin: 0.6rem 0;
    font-weight: 600;
  }
  .field input {
    max-width: 22rem;
    font-weight: 400;
  }
  .segmented {
    display: inline-flex;
    border: var(--border) solid var(--ink);
    border-radius: var(--radius);
    overflow: hidden;
    box-shadow: 3px 3px 0 var(--shadow);
    margin-top: 0.25rem;
  }
  .seg {
    background: var(--surface);
    border: none;
    border-right: var(--border) solid var(--ink);
    box-shadow: none;
    border-radius: 0;
    padding: 0.45rem 0.9rem;
    font-weight: 700;
    color: var(--muted);
    transition: none;
  }
  .seg:last-child {
    border-right: none;
  }
  @media (hover: hover) {
    .seg:hover {
      transform: none;
      box-shadow: none;
      color: var(--ink);
    }
  }
  .seg:active {
    transform: none;
    box-shadow: none;
  }
  .seg.on {
    background: var(--accent);
    color: var(--on-accent);
  }
</style>