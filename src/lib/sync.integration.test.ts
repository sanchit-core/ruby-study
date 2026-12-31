import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { loadEnv } from "vite";

// Integration tests for the sync PROTOCOL against the real Neon project.
// These hit the live Data API + Neon Auth, so they are gated behind
// RUN_LIVE_TESTS=1 and skipped in the default (offline) `npm test`.
//
//   RUN_LIVE_TESTS=1 npm test
//
// The two test accounts come from the environment (gitignored .env — see
// .env.example), so no credentials live in this repository. They are
// throwaway accounts holding throwaway rows, isolated by RLS.
//
// They cover the headless-testable scenarios from the spec:
//   - "same row edited on two devices"  -> latest-wins (older write rejected)
//   - "sync run twice"                   -> idempotent re-apply
//   - RLS isolation                      -> a user cannot see another's rows
// ("offline edit->reconnect" and "sync interrupted midway" need the Tauri app
//  and are validated in-app, not here.)

const AUTH_URL = import.meta.env.VITE_NEON_AUTH_URL as string | undefined;
const API_URL = import.meta.env.VITE_NEON_DATA_API_URL as string | undefined;
const ORIGIN = "http://localhost:1420"; // trusted localhost origin (dev)

// Read the live-test flag without pulling in @types/node (not a project dep).
const proc = (globalThis as {
  process?: {
    env?: Record<string, string | undefined>;
    cwd?: () => string;
  };
}).process;
const live = proc?.env?.RUN_LIVE_TESTS === "1" && !!AUTH_URL && !!API_URL;

async function jwtFor(email: string, password: string): Promise<string> {
  let res = await fetch(`${AUTH_URL}/sign-in/email`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: ORIGIN },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    res = await fetch(`${AUTH_URL}/sign-up/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: ORIGIN },
      body: JSON.stringify({ email, password, name: email }),
    });
  }
  const cookie = res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
  const sess = await fetch(`${AUTH_URL}/get-session`, {
    headers: { Origin: ORIGIN, Cookie: cookie },
  });
  const jwt = sess.headers.get("set-auth-jwt");
  if (!jwt) throw new Error("no set-auth-jwt header from get-session");
  return jwt;
}

async function api(jwt: string, path: string, init: RequestInit = {}) {
  return fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${jwt}`,
      ...(init.headers as Record<string, string> | undefined),
    },
  });
}

// Throwaway test accounts — env-provided, never committed. Vitest doesn't
// load .env into process.env, so fall back to vite's loadEnv (vite is already
// a dependency); shell env wins over .env when both are set.
const envFile = loadEnv("test", proc?.cwd?.() ?? ".", "RUBSTUDY_TEST_");
const A = {
  email: proc?.env?.RUBSTUDY_TEST_EMAIL_A ?? envFile.RUBSTUDY_TEST_EMAIL_A ?? "",
  password: proc?.env?.RUBSTUDY_TEST_PASSWORD_A ?? envFile.RUBSTUDY_TEST_PASSWORD_A ?? "",
};
const B = {
  email: proc?.env?.RUBSTUDY_TEST_EMAIL_B ?? envFile.RUBSTUDY_TEST_EMAIL_B ?? "",
  password: proc?.env?.RUBSTUDY_TEST_PASSWORD_B ?? envFile.RUBSTUDY_TEST_PASSWORD_B ?? "",
};

// Explicit failure beats a silent skip when live tests were asked for but
// aren't configured.
if (
  proc?.env?.RUN_LIVE_TESTS === "1" &&
  (!A.email || !A.password || !B.email || !B.password)
) {
  throw new Error(
    "RUN_LIVE_TESTS=1 but RUBSTUDY_TEST_* credentials are missing — see .env.example",
  );
}

describe.runIf(live)("sync protocol against real Neon", () => {
  let jwtA = "";
  let jwtB = "";
  const created: string[] = [];

  beforeAll(async () => {
    jwtA = await jwtFor(A.email, A.password);
    jwtB = await jwtFor(B.email, B.password);
  });

  afterAll(async () => {
    for (const id of created) {
      await api(jwtA, `/subjects?id=eq.${id}`, { method: "DELETE" });
    }
  });

  it("latest-wins: a newer write applies, an older write is rejected", async () => {
    const id = crypto.randomUUID();
    created.push(id);
    const t1 = "2026-01-01T00:00:00Z";
    const t2 = "2026-06-01T00:00:00Z";
    const t0 = "2025-01-01T00:00:00Z";

    let r = await api(jwtA, "/subjects", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ id, name: "LW Test", updated_at: t1 }),
    });
    expect(r.status).toBe(201);

    // device 2 writes a newer version -> allowed
    r = await api(jwtA, `/subjects?id=eq.${id}`, {
      method: "PATCH",
      body: JSON.stringify({ updated_at: t2 }),
    });
    expect(r.status).toBe(204);

    // device 1 (stale) tries to write an older version -> rejected
    r = await api(jwtA, `/subjects?id=eq.${id}`, {
      method: "PATCH",
      body: JSON.stringify({ updated_at: t0 }),
    });
    expect(r.status).toBe(400);
    const body = (await r.json()) as { message?: string };
    expect(body.message ?? "").toMatch(/stale write rejected/i);

    // the row keeps the newer version
    r = await api(jwtA, `/subjects?id=eq.${id}&select=updated_at`);
    const rows = (await r.json()) as { updated_at: string }[];
    expect(rows[0].updated_at).toMatch(/2026-06-01/);
  });

  it("RLS: a user cannot see another user's rows", async () => {
    const id = crypto.randomUUID();
    created.push(id);

    const rCreate = await api(jwtA, "/subjects", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        id,
        name: "RLS A",
        updated_at: new Date().toISOString(),
      }),
    });
    expect(rCreate.status).toBe(201);

    // B must NOT see A's subject
    const rB = await api(jwtB, `/subjects?id=eq.${id}&select=id`);
    expect(await rB.json()).toHaveLength(0);

    // A sees their own
    const rA = await api(jwtA, `/subjects?id=eq.${id}&select=id`);
    expect(await rA.json()).toHaveLength(1);
  });

  it("sync run twice: re-applying the same version is a no-op", async () => {
    const id = crypto.randomUUID();
    created.push(id);
    const t = "2026-03-01T00:00:00Z";

    const rInsert = await api(jwtA, "/subjects", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ id, name: "Idem", updated_at: t }),
    });
    expect(rInsert.status).toBe(201);
    const inserted = (await rInsert.json()) as { server_updated_at: string }[];
    const su1 = inserted[0].server_updated_at;

    // re-apply the exact same version (same updated_at) -> allowed, no change
    const rAgain = await api(jwtA, `/subjects?id=eq.${id}`, {
      method: "PATCH",
      body: JSON.stringify({ updated_at: t, name: "Idem" }),
    });
    expect([200, 204]).toContain(rAgain.status);

    const rCheck = await api(jwtA, `/subjects?id=eq.${id}&select=server_updated_at`);
    const rows = (await rCheck.json()) as { server_updated_at: string }[];
    expect(rows[0].server_updated_at).toBe(su1); // cursor unmoved -> idempotent
  });
});
