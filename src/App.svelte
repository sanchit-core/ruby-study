<script lang="ts">
  import { createNeonClient } from "./lib/neon";
  import { scheduleSync, runSync } from "./lib/sync";
  import { onLocalChange } from "./lib/syncBus";
  import Login from "./lib/Login.svelte";
  import Today from "./lib/Today.svelte";
  import Chapters from "./lib/Chapters.svelte";
  import Errors from "./lib/Errors.svelte";
  import Settings from "./lib/Settings.svelte";

  const client = createNeonClient();
  let userId = $state<string | null>(null);
  let loading = $state(true);
  let active = $state<"today" | "chapters" | "errors" | "settings">("today");

  async function checkSession() {
    try {
      const { data } = await client.auth.getSession();
      userId = data?.user?.id ?? null;
    } catch {
      userId = null;
    } finally {
      loading = false;
    }
  }

  $effect(() => {
    void checkSession();
  });

  // Sync triggers: run on sign-in/app start, on reconnect, and a few seconds
  // after any local change (db.ts emits via syncBus).
  $effect(() => {
    const id = userId;
    if (!id) return;
    const runIfOnline = () => {
      if (navigator.onLine) void runSync(id);
    };
    runIfOnline(); // sign-in / app start
    window.addEventListener("online", runIfOnline);
    const offChange = onLocalChange(() => scheduleSync(id));
    return () => {
      window.removeEventListener("online", runIfOnline);
      offChange();
    };
  });

  async function signOut() {
    try {
      await client.auth.signOut();
    } catch {
      /* ignore — clear local state regardless */
    }
    userId = null;
    active = "today";
  }
</script>

{#if loading}
  <p style="margin: 2rem; text-align: center;">Loading…</p>
{:else if userId}
  <nav class="topnav">
    <div class="topnav-inner">
      <span class="brand">Ruby-Study</span>
      <div class="tabs">
        <button
          class={active === "today" ? "tab on" : "tab"}
          onclick={() => (active = "today")}>Today</button
        >
        <button
          class={active === "chapters" ? "tab on" : "tab"}
          onclick={() => (active = "chapters")}>Chapters</button
        >
        <button
          class={active === "errors" ? "tab on" : "tab"}
          onclick={() => (active = "errors")}>Errors</button
        >
        <button
          class={active === "settings" ? "tab on" : "tab"}
          onclick={() => (active = "settings")}>Settings</button
        >
      </div>
      <button class="link" onclick={signOut}>Sign out</button>
    </div>
  </nav>

  {#if active === "today"}
    <Today userId={userId} />
  {:else if active === "chapters"}
    <Chapters userId={userId} />
  {:else if active === "errors"}
    <Errors userId={userId} />
  {:else}
    <Settings userId={userId} />
  {/if}
{:else}
  <Login onSignedIn={(id) => (userId = id)} />
{/if}

<style>
  .topnav {
    background: var(--surface);
    border-bottom: 3px solid var(--ink);
  }
  .topnav-inner {
    max-width: 860px;
    margin: 0 auto;
    padding: 0.6rem 1rem;
    display: flex;
    align-items: center;
    gap: 0.75rem;
    flex-wrap: wrap;
  }
  .brand {
    font-weight: 800;
    font-size: 1.15rem;
    letter-spacing: -0.01em;
    color: var(--accent); /* Main red — "Ruby" is a red stone, own it */
  }
  .tabs {
    display: flex;
    gap: 0.35rem;
    flex: 1;
    flex-wrap: wrap;
  }
  .tab {
    background: none;
    border: var(--border) solid transparent;
    box-shadow: none;
    padding: 0.3rem 0.7rem;
    color: var(--muted);
    font-weight: 700;
    font-size: 0.95rem;
    border-radius: var(--radius);
    transition: none;
  }
  @media (hover: hover) {
    .tab:hover {
      transform: none;
      /* Teal FILL (black text, 11.6:1) — teal text on the ground fails AA.
         Hover previews the selected state in the secondary colour. */
      background: var(--highlight);
      color: var(--on-highlight);
      border-color: var(--ink);
      box-shadow: 2px 2px 0 var(--shadow);
    }
  }
  .tab:active {
    transform: none;
    box-shadow: none;
  }
  .tab.on {
    color: var(--on-accent);
    background: var(--accent); /* Main red active tab — dominant on every screen */
    border-color: var(--ink);
    box-shadow: 2px 2px 0 var(--shadow);
  }
</style>