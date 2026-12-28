-- Ruby-Study local SQLite schema (the device source of truth).
--
-- Every row carries: id (uuid, made on the device), user_id, updated_at
-- (device edit time), deleted (soft delete). `dirty` marks rows not yet
-- pushed to Neon (used by Phase 3 sync).
--
-- "Ticked" is NEVER stored — it is derived as pyq_score >= target.
-- Idempotent: CREATE TABLE IF NOT EXISTS, safe to re-run.
-- Embedded into the Rust binary via include_str! and applied by
-- tauri-plugin-sql on first Database.load("sqlite:rubystudy.db").

CREATE TABLE IF NOT EXISTS settings (
  id         TEXT PRIMARY KEY,
  user_id    TEXT,
  key        TEXT NOT NULL,
  value      TEXT,
  updated_at TEXT NOT NULL,
  deleted    INTEGER NOT NULL DEFAULT 0,
  dirty      INTEGER NOT NULL DEFAULT 1,
  UNIQUE (user_id, key)
);

CREATE TABLE IF NOT EXISTS subjects (
  id         TEXT PRIMARY KEY,
  user_id    TEXT,
  name       TEXT NOT NULL,
  exam_date  TEXT,
  updated_at TEXT NOT NULL,
  deleted    INTEGER NOT NULL DEFAULT 0,
  dirty      INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS chapters (
  id              TEXT PRIMARY KEY,
  user_id         TEXT,
  subject_id      TEXT NOT NULL,
  name            TEXT NOT NULL,
  marks_weightage REAL,
  strength        TEXT,
  one_shot_done   INTEGER NOT NULL DEFAULT 0,
  notes_done      INTEGER NOT NULL DEFAULT 0,
  pyq_score       REAL,
  last_revised    TEXT,
  updated_at      TEXT NOT NULL,
  deleted         INTEGER NOT NULL DEFAULT 0,
  dirty           INTEGER NOT NULL DEFAULT 1,
  FOREIGN KEY (subject_id) REFERENCES subjects (id)
);

CREATE TABLE IF NOT EXISTS errors (
  id             TEXT PRIMARY KEY,
  user_id        TEXT,
  chapter_id     TEXT,
  question       TEXT,
  why_wrong      TEXT,
  correct_method TEXT,
  updated_at     TEXT NOT NULL,
  deleted        INTEGER NOT NULL DEFAULT 0,
  dirty          INTEGER NOT NULL DEFAULT 1,
  FOREIGN KEY (chapter_id) REFERENCES chapters (id)
);

CREATE INDEX IF NOT EXISTS idx_chapters_subject ON chapters (subject_id);
CREATE INDEX IF NOT EXISTS idx_errors_chapter ON errors (chapter_id);
