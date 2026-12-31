# Ruby-Study

Offline-first study tracker for Class 12 students — any board. A Tauri 2
desktop app with local SQLite as the source of truth and optional sync through
Neon Postgres (Data API + Neon Auth, row-level security per account).

Nothing about your syllabus is hardcoded: you enter your subjects, chapters,
exam dates, marks weightage, and target PYQ score. The app derives the rest.

## Features

- **Today queue** — derived study order: not-ticked chapters first, then weak /
  unstarted, then higher marks weightage. Ticking a chapter blurs it away.
- **Chapters** — per-subject pages with drag-to-reorder (order syncs across
  devices), PYQ correct/total entry, strength, revision date.
- **Derived completion** — a chapter ticks only when the one-shot and notes are
  done AND the PYQ score (correct ÷ total) reaches your target. Never stored,
  always derived.
- **Error log** — mistakes with photos of the correct method (compressed
  locally), grouped by subject and chapter.
- **Sync** — every write lands in SQLite first, then syncs (dirty-push,
  latest-wins pull, idempotent re-sync). Works offline; catches up on reconnect.
- **Light / dark / system themes**, neobrutalist UI.

## Stack

Tauri 2 · Svelte 5 (runes) · TypeScript · Vite · SQLite via `tauri-plugin-sql`
· Neon Postgres (Data API + Managed Better Auth) · Vitest

## Run it

Prerequisites: Node 20+, Rust/Cargo, Tauri Linux prereqs
(webkit2gtk-4.1, libsoup-3.0), a Neon project with Data API + Auth enabled.

```sh
cp .env.example .env    # then fill in the Neon URLs (see comments inside)
npm install
npm run tauri dev       # develop (Vite + Tauri window)
npm run tauri build -- --bundles deb   # production installer
```

The built app serves its UI from `http://localhost:<random-port>` (a custom
scheme would be rejected by Neon Auth) — see `src-tauri/src/lib.rs`.

## Tests

```sh
npm run check           # svelte-check (gate)
npm test                # unit tests (offline)
RUN_LIVE_TESTS=1 npm test  # + live sync-protocol tests against a real Neon
                          # project (needs RUBSTUDY_TEST_* throwaway accounts
                          # in .env — see .env.example)
```

## Docs

- `PRODUCT.md` — product truth and voice
- `DESIGN.md` — the neobrutalist design system
- `AGENTS.md` — repo conventions, rules, phase status
- `CHECKLIST.md` — release verification list

## License

Copyright (C) 2026 sanchit

This program is free software: you can redistribute it and/or modify it under
the terms of the GNU General Public License as published by the Free Software
Foundation, either version 3 of the License.

This program is distributed in the hope that it will be useful, but WITHOUT
ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS
FOR A PARTICULAR PURPOSE. See the GNU General Public License for more details.

See [LICENSE](LICENSE) for the full text.