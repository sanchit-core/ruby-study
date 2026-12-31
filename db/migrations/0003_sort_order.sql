-- Chapter display order (user-reorderable within a subject). Synced like every
-- other column: dirty push + latest-wins pull, so the order survives devices.
--
-- Idempotent: safe to re-run. The seed UPDATE does not change updated_at, so
-- the ruby_study_row() trigger passes (it rejects only strictly older writes)
-- and the sync cursor does not move — re-running is a no-op.
--
-- Apply with:
--   neon psql production --project-id crimson-sound-70359660 -- -f db/migrations/0003_sort_order.sql

alter table public.chapters
  add column if not exists sort_order integer not null default 0;

-- Seed with the order the app already displayed (alphabetical, case-insensitive)
-- per user + subject.
update public.chapters set sort_order = (
  select count(*)
  from public.chapters o
  where o.user_id = chapters.user_id
    and o.subject_id = chapters.subject_id
    and o.deleted = false
    and (
      lower(o.name) < lower(chapters.name)
      or (lower(o.name) = lower(chapters.name) and o.id < chapters.id)
    )
)
where deleted = false;