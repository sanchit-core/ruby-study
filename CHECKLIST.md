# RELEASE CHECKLIST — Ruby-Study

Last full pass: 2026-12-31 (machine checks run by the agent; in-app checks are
the user's). Re-run this list before every release.

## 1. Build & code health

- [x] `npm run check` — svelte-check: **0 errors, 0 warnings**
- [x] `npm run build` — vite prod build succeeds
- [x] `npm test` — unit tests: **24/24 pass** (21 offline + 3 gated live, see §3)
- [x] `cargo check` (src-tauri) — **clean, 0 warnings**
- [x] `npm audit` — **0 vulnerabilities** (moderate+)
- [x] No deprecated Svelte syntax (`{@const}`, `class:` directives) anywhere
- [x] Lockfiles committed and pinned (package-lock.json, Cargo.lock)

## 2. Data layer

- [x] SQLite migrations 1–4 all applied on device DB, `success = 1`
      (init, pyq_counts, chapter_sort_order, errors_correct_method_image)
- [x] Postgres migrations applied: `chapters.sort_order`,
      `errors.correct_method_image` present and writable
- [x] RLS **enabled on all 4 tables** (subjects, chapters, errors, settings),
      per-user `own rows` policies on each (verified via pg_policies)
- [x] Latest-wins trigger (`ruby_study_row()`) attached to all 4 tables
- [x] `sort_order` seeded uniquely per subject (verified: 15 chapters, ranks
      0–14, all distinct); new chapters append via MAX+1
- [x] Local writes go SQLite-first with `dirty = 1` (db.ts), sync pushes after

## 3. Sync (live protocol, `RUN_LIVE_TESTS=1 npm test`)

- [x] **Same row edited on two devices** → older write rejected
      (latest-wins trigger) — PASS
- [x] **Sync run twice** → idempotent re-apply, no duplicate rows — PASS
- [x] **RLS isolation** → user B cannot see or change user A's rows — PASS
- [x] Sync column lists match both schemas (incl. sort_order,
      correct_method_image); bool conversion 0/1 ↔ true/false unit-tested
- [ ] Offline edit → reconnect → syncs (needs the Tauri app — §6.7)
- [ ] Sync interrupted midway → resumes without corruption (needs app — §6.7)

## 4. Security posture

- [x] CSP enforced twice: `<meta>` in index.html + Tauri header config.
      `script-src 'self'` (no 'unsafe-inline' — theme script is external),
      `img-src data: blob:` (correct-method photos), `object-src 'none'`,
      `frame-ancestors 'none'`, connect-src limited to self + *.neon.tech + dev HMR
- [x] No XSS vectors in templates (no `{@html}`, innerHTML, srcdoc, eval) —
      all user data renders escaped
- [x] SQL fully parameterized ($n placeholders; only constant column-name
      arrays interpolate)
- [x] No secrets in `src/` or the built bundle (scanned dist/ for connection
      strings/keys — clean); `.env` never committed; gitignore correct
- [x] `DATABASE_URL` exists only in `.env` (out-of-band CLI use), never
      imported by app code
- [x] Tauri permissions minimal: no opener (removed), no shell/fs; HTTP
      capability scoped to `https://*.neon.tech/*` only
- [x] Photo pipeline fails safe: decode → canvas → JPEG re-encode (only images
      survive), 1280px cap, ~3.5MB data-URL cap with friendly errors
- [x] No PII in console logs (sync logs session boolean only; user id removed)
- [x] Test-account credentials are throwaway + gated behind RUN_LIVE_TESTS
- [x] Dependency audit clean (npm). Cargo audit not installed — optional add
- [ ] Pen-test tooling (Strix): blocked by skills-registry audit; decision
      pending (bypass + Docker + LLM key / Strix Cloud / skip)

## 5. Product rules (AGENTS.md / PRODUCT.md)

- [x] No hardcoded board, subject, chapter, exam date, or marks scheme in
      `src/` (grepped) — all user-entered
- [x] Pass mark is NOT a hardcoded rule: `DEFAULT_TARGET = 60` is a fallback
      the Settings screen can change; tick uses the stored target
- [x] Tick is derived, never stored: `one_shot_done AND notes_done AND
      pyq_score >= target` (derive.ts, unit-tested)
- [x] PYQ% derived from raw counts (divide-by-zero guarded)
- [x] Empty marks → ordering falls back to strength only
- [x] Re-syncing identical data is a no-op (conditional pull + trigger stamping)

## 6. In-app manual checks (USER — run in `npm run tauri dev`)

- [ ] 6.1 Login/sign-up in the app; friendly error on wrong password;
      duplicate sign-up 422 handled
- [ ] 6.2 Theme: no flash on reload; light/dark/system toggle persists across
      restart; system follows OS theme live
- [ ] 6.3 Chapters: add subject (+ exam date); add chapter (single + paste a
      list); subject drill-in/back; **drag-reorder** a chapter (grip) and
      keyboard ↑/↓ on a focused grip; order survives app restart; new chapters
      append at the end; delete chapter + subject (with confirm)
- [ ] 6.4 Today: queue order (not-ticked → weak/unstarted → higher marks);
      checkboxes pop on click; ticking the last condition **dusts the row
      away**; "Done"/"PYQ correct / total" labels on one line; subject chip
      sits at the right; next-exam + days-left line correct
- [ ] 6.5 Errors: subject → chapter → error drill-down with counts; add an
      error **with a photo** — thumbnail shows, survives restart, appears on
      the other device after sync; "No chapter" entry works; delete works
- [ ] 6.6 Settings: target score change updates the tick rule; JSON export
      downloads; **"Last sync" moves after Sync now**; "Data current as of"
      shows the server-confirmed time
- [ ] 6.7 Two devices, same account: reorder/add on A → appears on B after
      sync. **Offline test**: disconnect network, edit a chapter, reconnect →
      change syncs up. Edit the same chapter on both while offline →
      latest-wins, no corruption, no duplicate rows
- [ ] 6.8 Second account: sees none of the first account's data (RLS in-app)

## 7. Release build (USER)

- [ ] 7.1 `npm run tauri build -- --bundles deb` succeeds
      (AppImage currently skipped — network timeout fetching tooling)
- [ ] 7.2 Install the .deb, launch: **login works from the built app**
      (served from `http://localhost:<random-port>` — the origin Neon Auth
      trusts; dev-verified only so far)
- [ ] 7.3 CSP doesn't break the built app (no blank page, no CSP console
      errors; theme-init applies with no flash)
- [ ] 7.4 Sync works in the built app (sign in → data appears)
- [ ] 7.5 Android/Windows: **UNTESTED** — manual checklist required before
      claiming support (AGENTS.md rule)