# Ruby-Study — AGENTS.md

Study tracker for Class 12 students (any board). Offline-first Tauri 2 app,
SQLite on device, sync via Neon Postgres (Data API + Neon Auth). Two users,
separate accounts, RLS keeps data apart. Android / Linux / Windows.

## Stack
- Tauri 2, Svelte 5, TypeScript, Vite
- Local SQLite via `tauri-plugin-sql` (source of truth the UI reads/writes)
- Neon Postgres + Neon Data API + Neon Auth (Managed Better Auth) for sync
- Vitest for tests; GitHub Actions for builds
- **Prod webview origin**: the built UI is served from `http://localhost:<random-port>`
  by `tauri-plugin-localhost`, NOT the `tauri://localhost` custom scheme. Neon Auth
  only trusts http(s) origins and rejects `tauri://` with "Invalid origin" (and a
  custom scheme can't be whitelisted as a trusted domain). The window is therefore
  created programmatically in `src-tauri/src/lib.rs` (removed from `tauri.conf.json`),
  and the `default` capability grants IPC to that origin via `remote.urls`
  (`http://localhost:*`). `tauri dev` is unchanged (still the Vite dev server).
  Neon fetches still route through `@tauri-apps/plugin-http` (Rust), see
  `src/lib/tauriFetchSetup.ts`.

## Commands
```
npm run dev          # Vite dev server only (frontend)
npm run tauri dev    # Vite + Tauri desktop window — use this to run the app
npm run check        # svelte-check / typecheck  (gate before done)
npm test             # vitest                     (gate before done)
cargo check          # in src-tauri/              (gate before done)
npm run build        # frontend prod build (vite)
npm run tauri build  # desktop installers (Linux/Win/mac)

# Apply a migration (via Neon CLI; the app never holds a connection string):
neon psql production --project-id crimson-sound-70359660 -- -f db/migrations/000X.sql
```
> Migrations are applied out-of-band with the Neon CLI. The app only uses public
> Data API + Auth URLs (see `.env`).

## Rules (do not violate)
- Never hardcode a board, subject, chapter, exam date, pass mark, or marks scheme.
- "Ticked"/complete is **derived**: `one_shot_done AND notes_done AND pyq_score >= target`
  (all three must hold); never store it.
- Don't invent syllabus chapters or marks — users enter them. If marks are empty,
  order by strength only.
- Every write goes to **SQLite first**, then the row is marked unsent.
- Sync: push unsent rows, then pull rows with newer `server_updated_at` (small
  overlap). Latest `updated_at` wins — enforced in Postgres too (trigger).
  Syncing the same data twice must be a no-op.
- The app must **never** contain a DB connection string or admin key. Only public
  endpoint URLs (Data API, Neon Auth) ship in the app.
- Secrets live in `.env` (gitignored). Provide/keep `.env.example`.
- Migrations live in `db/migrations/`. Applied out-of-band (script + `.env`),
  never from the app.
- Check **current official docs** for every library before using it. Do not rely
  on memory for APIs. Pin versions; commit lockfiles.
- Ask before: adding a dependency, destructive ops, `sudo`, installing system
  packages, or running anything risky.

## Testing / done
- Unit: tick rule w/ different targets, empty marks & exam dates, Today ordering,
  days-left, conflict handling.
- Sync: offline edit→reconnect; same row edited on two devices; delete on one
  device; sync interrupted midway; sync run twice.
- RLS: neither account can see or change the other's rows.
- Before saying a phase is done: `npm run check`, `npm test`, `cargo check`,
  and a production build must pass.
- Never claim a platform works unless it was actually run there. Say **untested**
  otherwise. Provide a manual checklist for Android, Linux, Windows.

## Bug fixing
1. Reproduce + write down steps. 2. Failing test where possible.
3. Find root cause (read logs, don't guess). 4. Smallest fix, run all tests.
5. Commit with what broke and why. Never delete/weaken a test to pass.
   If two attempts fail, stop and ask.

## Phase status
- [x] Phase 0 — toolchain + repo + this file
- [x] Phase 1 — Login spike — **DONE**. Backend proven (sign-up→JWT→Data API
      insert/select, RLS isolation) **and** in-app Tauri webview login confirmed on
      desktop by the user. Friendly auth-error handling added. (Duplicate-sign-up
      422 is expected/benign — Neon rejects duplicate sign-ups.)
- [x] Phase 2 — SQLite + Chapters screen — **DONE**. `tauri-plugin-sql`, schema
      (001_init + 002_pyq_counts, embedded), CRUD (`src/lib/db.ts`), Login→Chapters
      UI. Strength defaults to "not started"; PYQ% derived from correct/total.
      Gates pass; **in-app desktop run confirmed by the user**. (Tick/PYQ unit
      tests folded into Phase 4.)
- [~] Phase 3 — Sync + RLS — code + tests complete: Postgres schema/RLS/trigger
      (`0002`), sync engine (push/pull, latest-wins, idempotent), trigger wiring
      (app start / reconnect / debounce), unit tests (8) + gated live protocol
      test (latest-wins, RLS isolation, idempotency) via `RUN_LIVE_TESTS=1 npm test`.
      **In-app full-flow validation pending** (offline edit→reconnect needs `tauri dev`).
- [ ] Phase 4 — Today, Errors, Settings
- [ ] Phase 5 — GitHub Actions (APK, Windows installer, Linux AppImage + .deb)

## Environment (detected)
- OS: CachyOS (Arch) Linux, x86_64
- Node v26.15.0, npm 12.2.3 (system)
- Rust/Cargo 1.101.0, git 2.98.0
- Tauri Linux prereqs: webkit2gtk-4.1 OK, libsoup-3.0 OK, openssl OK;
  `libayatana-appindicator` MISSING (needed later for Linux build/tray)
- Java 21 OK; Android SDK NOT installed (CI can build APK without it)
- Neon Data API requires Postgres **18 or earlier** (no PG19 support)
- Neon CLI `neon` 9.25.0 installed + logged in; project **Ruby-Study** id
  `crimson-sound-70359660`, branch `production`, region `aws-ap-southeast-1`, PG 18
- Data API active (`public` schema, role claim `$.role`); Neon Auth (Managed Better
  Auth) enabled, email/password. `psql` not installed — migrations use the Neon CLI's
  embedded psql. `sqlite3` available. Neon agent skills live in `.agents/skills/`
  (lockfile `skills-lock.json`).
