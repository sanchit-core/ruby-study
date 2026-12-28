# Ruby-Study — AGENTS.md

Study tracker for Class 12 students (any board). Offline-first Tauri 2 app,
SQLite on device, sync via Neon Postgres (Data API + Neon Auth). Two users,
separate accounts, RLS keeps data apart. Android / Linux / Windows.

## Stack
- Tauri 2, Svelte 5, TypeScript, Vite
- Local SQLite via `tauri-plugin-sql` (source of truth the UI reads/writes)
- Neon Postgres + Neon Data API + Neon Auth (Managed Better Auth) for sync
- Vitest for tests; GitHub Actions for builds

## Commands
```
npm run dev          # Vite dev server + Tauri desktop window
npm run check        # svelte-check / typecheck  (gate before done)
npm test             # vitest                     (gate before done)
cargo check          # in src-tauri/              (gate before done)
npm run build        # frontend prod build
npm run tauri build  # desktop installers (Linux/Win/mac)
npm run db:migrate   # apply db/migrations/*.sql using .env connection string
```
> Phase 0: only git is set up. Commands above become real as phases land.

## Rules (do not violate)
- Never hardcode a board, subject, chapter, exam date, pass mark, or marks scheme.
- "Ticked" is **derived** (`pyq_score >= target`); never store it.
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
- [ ] Phase 1 — Login spike (Neon Auth + Data API in Tauri, desktop & Android)
- [ ] Phase 2 — Scaffold, SQLite, Chapters screen
- [ ] Phase 3 — Sync + RLS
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
