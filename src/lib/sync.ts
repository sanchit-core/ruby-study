import { createNeonClient } from "./neon";
import { getDb } from "./db";
import {
  TABLE_DEFS,
  convertForPush,
  convertForPull,
  type TableName,
} from "./syncConvert";

// ---------------------------------------------------------------------------
// Phase 3 sync engine: local SQLite (source of truth) <-> Neon Postgres.
//
// Model:
//   - Every local write sets dirty = 1 (see db.ts). Push sends dirty rows.
//   - Push uses update-then-insert (neon-js has no upsert). The Postgres
//     ruby_study_row() trigger rejects a write whose updated_at is older than
//     the stored one, so a stale device can never overwrite a newer version.
//   - Pull fetches rows with server_updated_at > cursor (minus a small overlap
//     so nothing is missed) and applies them to SQLite only when the server
//     version is newer (ON CONFLICT ... WHERE), making re-sync a no-op.
//   - Order respects FKs: subjects -> chapters -> errors -> settings.
//
// Pure transformations live in syncConvert.ts (unit-tested). Scheduling
// triggers (app start, reconnect, debounce-after-change) are wired in App.svelte.
// ---------------------------------------------------------------------------

// FK-safe order for both push and pull.
const SYNC_ORDER: TableName[] = ["subjects", "chapters", "errors", "settings"];

// Re-pull a small window so rows committed during a pull are not missed.
const OVERLAP_MS = 5000;

type NeonClient = ReturnType<typeof createNeonClient>;
let clientPromise: Promise<NeonClient> | null = null;
function getClient(): Promise<NeonClient> {
  if (!clientPromise) clientPromise = Promise.resolve(createNeonClient());
  return clientPromise;
}

export interface SyncResult {
  pushed: number;
  pulled: number;
  stale: number; // local rows rejected by the server (newer version exists)
  errors: string[];
}

/**
 * Push every dirty row of one table, then mark it clean.
 * A row the server rejects as stale is counted and left dirty; the pull below
 * brings the newer version down (which clears dirty via the conditional apply).
 */
async function pushTable(
  table: TableName,
  userId: string,
): Promise<{ pushed: number; stale: number; errors: string[] }> {
  const db = await getDb();
  const client = await getClient();
  const { cols } = TABLE_DEFS[table];

  const dirtyRows = await db.select<Record<string, unknown>[]>(
    `SELECT ${cols.join(", ")} FROM ${table} WHERE user_id = $1 AND dirty = 1`,
    [userId],
  );

  let pushed = 0;
  let stale = 0;
  const errors: string[] = [];

  for (const raw of dirtyRows) {
    const row = convertForPush(table, raw);
    try {
      // update-then-insert: try to update the existing row first.
      const { data: updated, error: updErr } = await client
        .from(table)
        .update(row)
        .eq("id", row.id)
        .select();
      if (updErr) throw updErr;
      if (!updated || updated.length === 0) {
        // no existing row -> insert
        const { error: insErr } = await client.from(table).insert(row);
        if (insErr) throw insErr;
      }
      await db.execute(`UPDATE ${table} SET dirty = 0 WHERE id = $1`, [row.id]);
      pushed++;
    } catch (e) {
      // neon-js errors are plain objects ({ message, code, ... }), not Error
      // instances — log the raw object so the real cause is visible.
      console.error("[ruby-study] push error:", table, row.id, e);
      const msg = e instanceof Error ? e.message : String(e);
      if (/stale write rejected/i.test(msg)) {
        stale++;
      } else {
        errors.push(`${table}/${String(row.id)}: ${msg}`);
      }
    }
  }
  return { pushed, stale, errors };
}

/**
 * Pull rows newer than the cursor for one table and apply them to SQLite only
 * when the server version is newer (latest-wins). Returns the new cursor.
 */
async function pullTable(
  table: TableName,
  userId: string,
  cursorIso: string | null,
): Promise<{ pulled: number; maxServerUpdatedAt: string | null; errors: string[] }> {
  const db = await getDb();
  const client = await getClient();
  const { cols } = TABLE_DEFS[table];

  // Overlap the cursor so rows committed during the pull are not missed.
  const cursor = cursorIso
    ? new Date(new Date(cursorIso).getTime() - OVERLAP_MS).toISOString()
    : null;

  let query = client.from(table).select("*").eq("user_id", userId);
  if (cursor) query = query.gt("server_updated_at", cursor);

  const { data: remoteRows, error } = await query;
  if (error) {
    return { pulled: 0, maxServerUpdatedAt: null, errors: [`${table}: ${error.message}`] };
  }

  let pulled = 0;
  let maxServerUpdatedAt: string | null = null;
  const errors: string[] = [];

  for (const raw of (remoteRows ?? []) as Record<string, unknown>[]) {
    const row = convertForPull(table, raw);
    const serverUpdatedAt = String(raw.server_updated_at ?? "");
    if (serverUpdatedAt && (!maxServerUpdatedAt || serverUpdatedAt > maxServerUpdatedAt)) {
      maxServerUpdatedAt = serverUpdatedAt;
    }
    try {
      // Conditional upsert: only apply when the server version is newer.
      const placeholders = cols.map((_, i) => `$${i + 1}`).join(", ");
      const updates = cols
        .filter((c) => c !== "id")
        .map((c) => `${c} = excluded.${c}`)
        .join(", ");
      await db.execute(
        `INSERT INTO ${table} (${cols.join(", ")}, dirty) VALUES (${placeholders}, 0)
         ON CONFLICT(id) DO UPDATE SET ${updates}, dirty = 0
         WHERE excluded.updated_at > ${table}.updated_at`,
        cols.map((c) => row[c] ?? null),
      );
      pulled++;
    } catch (e) {
      errors.push(
        `${table}/${String(raw.id)}: ${e instanceof Error ? e.message : String(e)}`,
      );
    }
  }
  return { pulled, maxServerUpdatedAt, errors };
}

/**
 * Run a full sync: push all dirty rows (FK order), then pull newer rows (FK
 * order), then advance the per-user last_sync cursor.
 */
export async function sync(userId: string): Promise<SyncResult> {
  const db = await getDb();
  const result: SyncResult = { pushed: 0, pulled: 0, stale: 0, errors: [] };

  // Diagnostic: confirm whether this (shared) client actually carries a
  // session. Logs the boolean only — no user id, nothing identifying.
  const diagClient = await getClient();
  const diagSess = await diagClient.auth.getSession();
  console.log(
    "[ruby-study] sync auth — session:",
    diagSess?.data?.session ? "yes" : "no",
    "| err:",
    diagSess?.error?.message ?? "none",
  );

  // Read the cursor from local settings.
  const cursorRows = await db.select<{ value: string }[]>(
    "SELECT value FROM settings WHERE user_id = $1 AND key = 'last_sync_at' AND deleted = 0",
    [userId],
  );
  const cursor = cursorRows[0]?.value ?? null;

  // Push (FK order).
  for (const table of SYNC_ORDER) {
    const r = await pushTable(table, userId);
    result.pushed += r.pushed;
    result.stale += r.stale;
    result.errors.push(...r.errors);
  }

  // Pull (FK order), advancing the cursor as we go.
  let runningCursor = cursor;
  for (const table of SYNC_ORDER) {
    const r = await pullTable(table, userId, runningCursor);
    result.pulled += r.pulled;
    result.errors.push(...r.errors);
    if (r.maxServerUpdatedAt && (!runningCursor || r.maxServerUpdatedAt > runningCursor)) {
      runningCursor = r.maxServerUpdatedAt;
    }
  }

  // Persist the new cursor.
  if (runningCursor && runningCursor !== cursor) {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    await db.execute(
      `INSERT INTO settings (id, user_id, key, value, updated_at, deleted, dirty)
       VALUES ($1, $2, 'last_sync_at', $3, $4, 0, 0)
       ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, dirty = 0`,
      [id, userId, runningCursor, now],
    );
  }

  console.log("[ruby-study] sync result:", result);
  return result;
}

// ---------------------------------------------------------------------------
// Scheduling helpers. App.svelte wires the triggers: run on sign-in/app start,
// on reconnect (online), and debounced after a local change (scheduleSync).
// ---------------------------------------------------------------------------

let syncTimer: ReturnType<typeof setTimeout> | null = null;
let syncing = false;
let lastResult: SyncResult | null = null;

export function getLastSyncResult(): SyncResult | null {
  return lastResult;
}

// When this device last COMPLETED a sync successfully (client clock). This is
// the "Last sync" line in Settings; the data cursor (last_sync_at) is a
// different thing — the newest server-confirmed data change. A sync with
// nothing to push/pull still completes, so this moves even when the cursor
// doesn't.
let lastSyncDoneAt: string | null = null;

export function getLastSyncDoneAt(): string | null {
  return lastSyncDoneAt;
}

type SyncDoneListener = (result: SyncResult) => void;
const syncDoneListeners = new Set<SyncDoneListener>();

/**
 * Subscribe to sync completion — fires after EVERY sync, background or
 * manual. Settings uses this so the server-confirmed last-sync time updates
 * without a manual refresh. Returns an unsubscribe function.
 */
export function onSyncDone(cb: SyncDoneListener): () => void {
  syncDoneListeners.add(cb);
  return () => {
    syncDoneListeners.delete(cb);
  };
}

/** Schedule a debounced sync (a few seconds after the last local change). */
export function scheduleSync(userId: string, delayMs = 3000): void {
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    syncTimer = null;
    void runSync(userId);
  }, delayMs);
}

/** Run a sync immediately (coalescing concurrent calls). */
export async function runSync(userId: string): Promise<SyncResult | null> {
  if (syncing) return null; // already running; the debounced call will catch up
  syncing = true;
  try {
    lastResult = await sync(userId);
    return lastResult;
  } catch (e) {
    lastResult = {
      pushed: 0,
      pulled: 0,
      stale: 0,
      errors: [e instanceof Error ? e.message : String(e)],
    };
    return lastResult;
  } finally {
    syncing = false;
    if (lastResult) {
      if (lastResult.errors.length === 0) {
        lastSyncDoneAt = new Date().toISOString();
      }
      for (const cb of syncDoneListeners) cb(lastResult);
    }
  }
}
