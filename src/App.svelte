<script lang="ts">
  import { createNeonClient } from "./lib/neon";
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
