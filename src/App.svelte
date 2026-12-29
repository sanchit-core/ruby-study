<script lang="ts">
  import { createNeonClient } from "./lib/neon";
  import { scheduleSync, runSync } from "./lib/sync";
  import { onLocalChange } from "./lib/syncBus";
  import Login from "./lib/Login.svelte";
  import Chapters from "./lib/Chapters.svelte";

  const client = createNeonClient();
  let userId = $state<string | null>(null);
  let loading = $state(true);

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
  }
</script>

{#if loading}
  <p style="font-family: system-ui, sans-serif; margin: 2rem; text-align: center;">
    Loading…
  </p>
{:else if userId}
  <Chapters userId={userId} onSignOut={signOut} />
{:else}
  <Login onSignedIn={(id) => (userId = id)} />
{/if}
