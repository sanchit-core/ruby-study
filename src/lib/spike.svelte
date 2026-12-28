<script lang="ts">
  import { createNeonClient } from "./neon";

  const client = createNeonClient();

  let email = $state("");
  let password = $state("");
  let name = $state("");
  let status = $state("");
  let error = $state("");
  let busy = $state(false);

  // Turn a thrown Neon Auth / Data API error into something a student can act on.
  // Better Auth returns e.g. USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL / PASSWORD_TOO_SHORT.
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
      status = `Sign-up OK — user id: ${data?.user?.id ?? "?"}`;
    });
  }

  async function signIn() {
    await run(async () => {
      const { data } = await client.auth.signIn.email({ email, password });
      status = `Sign-in OK — user id: ${data?.user?.id ?? "?"}`;
    });
  }

  async function ping() {
    await run(async () => {
      const { data, error: qErr } = await client
        .from("spike_ping")
        .insert({ note: `ping from ${new Date().toISOString()}` })
        .select();
      if (qErr) throw new Error(qErr.message);
      status = `Data API OK — rows: ${JSON.stringify(data)}`;
    });
  }
</script>

<main>
  <h1>Ruby-Study — login spike</h1>
  <p class="hint">
    Proves Neon Auth + Data API work inside Tauri. Sign up / sign in, then ping
    the Data API (writes + reads the <code>spike_ping</code> table under RLS).
  </p>

  <label>email <input bind:value={email} type="email" autocomplete="username" /></label>
  <label>password <input bind:value={password} type="password" autocomplete="current-password" /></label>
  <label>name (for sign-up) <input bind:value={name} /></label>

  <div class="row">
    <button onclick={signUp} disabled={busy}>Sign up</button>
    <button onclick={signIn} disabled={busy}>Sign in</button>
    <button onclick={ping} disabled={busy}>Ping Data API</button>
  </div>

  {#if status}<p class="ok">{status}</p>{/if}
  {#if error}<p class="err">{error}</p>{/if}
</main>

<style>
  main {
    font-family: system-ui, sans-serif;
    max-width: 480px;
    margin: 2rem auto;
    padding: 0 1rem;
  }
  .hint {
    color: #666;
  }
  label {
    display: block;
    margin: 0.6rem 0;
  }
  input {
    width: 100%;
    padding: 0.45rem;
    box-sizing: border-box;
  }
  .row {
    display: flex;
    gap: 0.5rem;
    margin: 1rem 0;
    flex-wrap: wrap;
  }
  button {
    padding: 0.5rem 0.8rem;
  }
  .ok {
    color: #157f3d;
    white-space: pre-wrap;
    word-break: break-all;
  }
  .err {
    color: #b00020;
    white-space: pre-wrap;
    word-break: break-all;
  }
</style>
