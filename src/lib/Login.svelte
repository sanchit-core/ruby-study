<script lang="ts">
  import { createNeonClient } from "./neon";

  let { onSignedIn }: { onSignedIn: (userId: string) => void } = $props();

  const client = createNeonClient();

  let email = $state("");
  let password = $state("");
  let name = $state("");
  let status = $state("");
  let error = $state("");
  let busy = $state(false);

  function friendlyError(e: unknown): string {
    let msg = "";
    if (e instanceof Error) msg = e.message;
    else if (e && typeof e === "object")
      msg = String((e as { message?: unknown }).message ?? "");
    else msg = String(e);

    let extra = "";
    if (e && typeof e === "object") {
      const o = e as Record<string, unknown>;
      const body = o.body;
      extra = `${String(o.code ?? "")} ${
        typeof body === "object" && body !== null
          ? JSON.stringify(body)
          : String(body ?? "")
      }`;
    }

    const hay = `${msg} ${extra}`.toLowerCase();
    if (hay.includes("already exists") || hay.includes("already_exists")) {
      return "This email is already registered — please use Sign in instead.";
    }
    if (hay.includes("password too short")) {
      return "Password is too short — use a longer password.";
    }
    if (hay.includes("invalid") && hay.includes("credential")) {
      return "Wrong email or password.";
    }
    return msg || "Something went wrong";
  }

  async function run(fn: () => Promise<void>) {
    error = "";
    status = "";
    busy = true;
    try {
      await fn();
    } catch (e) {
      error = friendlyError(e);
    } finally {
      busy = false;
    }
  }

  async function signUp() {
    await run(async () => {
      const { data } = await client.auth.signUp.email({
        email,
        password,
        name: name || email,
      });
      const id = data?.user?.id;
      if (!id) throw new Error("Sign-up succeeded but no user id returned");
      onSignedIn(id);
    });
  }

  async function signIn() {
    await run(async () => {
      const { data } = await client.auth.signIn.email({ email, password });
      const id = data?.user?.id;
      if (!id) throw new Error("Sign-in succeeded but no user id returned");
      onSignedIn(id);
    });
  }
</script>

<main>
  <h1>Ruby-Study</h1>
  <p class="hint">Sign in to your study tracker.</p>

  <label class="field">
    <span class="field-label">Email</span>
    <input bind:value={email} type="email" autocomplete="username" />
  </label>
  <label class="field">
    <span class="field-label">Password</span>
    <input bind:value={password} type="password" autocomplete="current-password" />
  </label>
  <label class="field">
    <span class="field-label">Name (for sign-up)</span>
    <input bind:value={name} />
  </label>

  <div class="row">
    <button class="primary" onclick={signIn} disabled={busy}>Sign in</button>
    <button onclick={signUp} disabled={busy}>Sign up</button>
  </div>

  {#if status}<p class="ok">{status}</p>{/if}
  {#if error}<p class="err">{error}</p>{/if}
</main>

<style>
  main {
    max-width: 420px;
    margin: 3rem auto;
    padding: 1.5rem;
    background: var(--surface);
    border: var(--border) solid var(--ink);
    border-radius: var(--radius);
    box-shadow: 6px 6px 0 var(--shadow);
  }
  h1 {
    font-size: 1.8rem;
    margin-bottom: 0.25rem;
  }
  .field {
    margin-bottom: 0.85rem;
  }
  .field input {
    width: 100%;
  }
  .row {
    display: flex;
    gap: 0.6rem;
    margin: 1.25rem 0 0.5rem;
  }
  .row button {
    flex: 1;
  }
  .err {
    overflow-wrap: anywhere;
  }
</style>
