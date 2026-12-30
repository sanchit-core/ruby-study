# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

<!-- Tauri 2 desktop + Android app: Svelte 5 in a native webview. One responsive
web design language, adapted across Android (phone) and Linux/Windows (desktop),
used equally on both. -->

## Users

- **Primary:** Class 12 students preparing for board exams, on any board. Two real
  users today — one on CBSE, one on Maharashtra State Board — each with their own
  account and private data.
- **Situation:** daily study plus board-exam prep, on phone (Android) and desktop
  (Linux/Windows) equally.
- **Job:** work through the syllabus chapter by chapter with one fixed study loop —
  one-shot lecture → short notes → PYQ (past-year-question) practice → tick the
  chapter only when the one-shot, the notes, AND the PYQ target are all done — and
  always know what to study next.

## Product Purpose

Ruby-Study is an offline-first study tracker that turns a Class 12 syllabus into a
chapter-by-chapter checklist driven by one fixed study loop. A student opens it,
sees the next chapters to study and which are weak, records progress (one-shot
done, notes done, PYQ score), and gets a "ticked"/complete mark only when they've
done the one-shot, made the notes, AND reached their PYQ target. Success = a
student can pick up phone or laptop, study offline, and trust the progress is
theirs and synced.

## Positioning

Not board-specific and not a content app: it never hardcodes a board, subject,
chapter, exam date, pass mark, or marks scheme — the student enters all of it, so
the same tool works for CBSE, Maharashtra State Board, or any other board. It is a
private, personal, offline-first tracker (local SQLite as the source of truth,
per-user RLS sync) with a **derived** tick (one-shot + notes done + PYQ ≥ your
target) rather than stored or social features. No charts, notifications, AI, or
sharing in v1.

## Operating Context

- Used on Android (phone) and Linux/Windows (desktop) **equally**.
- Study ritual per chapter: watch a one-shot lecture → write short notes →
  practice PYQs (written) → enter correct/total → the chapter ticks only when the
  one-shot, notes, and PYQ % ≥ target are all complete.
- Works fully offline; syncs to Neon Postgres when connected (latest-edit-wins).
- Two separate users (different boards) share one Neon project, isolated by RLS.
- Chapters are entered by the student, including pasting a whole list of chapter
  names at once. Marks weightage per chapter is optional.

## Capabilities and Constraints

**v1 features**
- **Today:** days left to the next exam + the next chapters to study (order:
  not-ticked first, then weak/unstarted, then higher marks weightage).
- **Chapters:** grouped by subject; add/edit/delete subjects and chapters;
  paste-list bulk add. Fields: name, marks weightage (optional), strength
  (strong / weak / not_started, defaults to not_started), one-shot done, notes
  done, PYQ %, last revised.
- **Errors:** question, chapter, why it was wrong, correct method; filter by chapter.
- **Settings:** board (free text), target score % (default 60), exam date per
  subject (optional), sign in/out, sync now, last sync time, export all data as JSON.

**Durable rules (must preserve)**
- "Ticked"/complete is **derived**: `one_shot_done AND notes_done AND pyq_score >= target`
  (all three must hold); never stored.
- PYQ % is **derived** from the student's correct/total inputs
  (`correct/total*100`, null when total is 0/empty).
- Never hardcode a board, subject, chapter, exam date, pass mark, or marks scheme.
- Offline-first: every write goes to local SQLite first; sync pushes/pulls later.
- Latest `updated_at` wins, enforced in Postgres too; re-syncing the same data is
  a no-op.
- The app never contains a DB connection string or admin key — only public Data
  API + Auth URLs. Secrets live in `.env` (gitignored).
- RLS isolates users; neither account can see or change the other's rows.

**Not in v1:** charts, notifications, AI features, sharing.

**Stack (context, not a greenfield choice):** Tauri 2, Svelte 5, TypeScript, Vite,
SQLite via `tauri-plugin-sql`, Neon Postgres + Data API + Neon Auth (Managed
Better Auth), Vitest, GitHub Actions.

## Brand Commitments

- Name: **Ruby-Study**.
- Voice/tone: **neutral / functional** (decided 2026-12-30). Clear and direct —
  "Chapters", "3 due today", "Next: Electrostatics (weak, 25 marks)". Matches
  the small-and-fast principle and the existing Login/Chapters screens; no
  coach-style encouragement or exclamation.

## Evidence on Hand

- The running app: Chapters + Login screens (functional; visual system not yet
  documented). Local SQLite schema + migrations in `db/migrations/`.
- The product spec (study loop, rules, feature list) and `AGENTS.md`.
- The live Neon project "Ruby-Study" (id `crimson-sound-70359660`, branch
  `production`, Postgres 18) with Data API + Neon Auth enabled.
- **Absent (do not fabricate):** real user data, testimonials, case studies,
  press, or marketing assets — this is a personal tool for two students.

## Product Principles

1. **Offline-first.** The device is the source of truth; the app is fully usable
   with no connection and syncs when back online.
2. **Never hardcode.** Board, subject, chapter, exam date, pass mark, and marks
   all come from the student — the tool adapts to any board.
3. **The tick is earned.** A chapter is complete only when the student has done the
   one-shot, made the notes, AND scored at/above their PYQ target — derived, never
   stored, never asserted.
4. **Private by default.** Separate accounts, RLS-isolated data, no sharing in v1.
5. **Small and fast.** Minimal, quick on phone or desktop; no feature bloat.

## Accessibility & Inclusion

No specific needs established (confirmed by the user). Use standard accessible
defaults: semantic HTML, sufficient contrast, keyboard-navigable, and readable on
small phone screens.
