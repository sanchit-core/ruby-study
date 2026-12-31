-- User-defined chapter order within a subject. The order is user data: it
-- syncs like every other column (dirty push + latest-wins pull), so a reorder
-- on one device shows up on the others. Applied after 002_pyq_counts;
-- tauri-plugin-sql runs each migration once (version-tracked).

ALTER TABLE chapters ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0;

-- Seed with the order the app already displayed (alphabetical, case-insensitive)
-- per user + subject, so the migration is visually a no-op. Deleted rows keep 0;
-- they are hidden anyway.
UPDATE chapters SET sort_order = (
  SELECT COUNT(*)
  FROM chapters o
  WHERE o.user_id = chapters.user_id
    AND o.subject_id = chapters.subject_id
    AND o.deleted = 0
    AND (
      o.name COLLATE NOCASE < chapters.name COLLATE NOCASE
      OR (o.name COLLATE NOCASE = chapters.name COLLATE NOCASE AND o.rowid < chapters.rowid)
    )
)
WHERE deleted = 0;