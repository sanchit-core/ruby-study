-- Correct-method photos for logged errors: compressed JPEG data URLs, synced
-- like every other text column (dirty push + latest-wins pull).
--
-- Idempotent: safe to re-run. Nullable, no backfill — no trigger interaction.
--
-- Apply with:
--   neon psql production --project-id crimson-sound-70359660 -- -f db/migrations/0004_errors_image.sql

alter table public.errors add column if not exists correct_method_image text;