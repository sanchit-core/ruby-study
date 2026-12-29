-- Ruby-Study core Postgres schema (Phase 3: sync + RLS).
--
-- Mirrors the local SQLite schema with Postgres types, plus server_updated_at
-- (stamped by trigger) as the sync pull cursor. Every row carries:
--   id (uuid, made on the device), user_id, updated_at (device edit time),
--   deleted (soft delete).
--
-- Security: Row-Level Security on every table — a user can only read/write
-- rows whose user_id = auth.uid() (the Neon Auth JWT sub).
--
-- Conflict rule: latest updated_at wins. An older device write can never
-- overwrite a newer version (enforced by the ruby_study_row() trigger).
--
-- Idempotent: safe to re-run.
--
-- Apply with:
--   neon psql production --project-id crimson-sound-70359660 -- -f db/migrations/0002_core_schema.sql

-- ---------------------------------------------------------------------------
-- Helper: latest-wins enforcement + server_updated_at stamping
-- ---------------------------------------------------------------------------
create or replace function ruby_study_row()
returns trigger
language plpgsql
as $$
begin
  -- An older device write must never overwrite a newer version.
  if new.updated_at < old.updated_at then
    raise exception 'stale write rejected: a newer version exists for this row';
  end if;
  -- Stamp server time only on a real change, so re-syncing identical data
  -- does not move the sync cursor (re-sync of the same data = no-op).
  if new.updated_at > old.updated_at then
    new.server_updated_at := now();
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- settings (key/value per user: board, target_score, last_sync_at, ...)
-- ---------------------------------------------------------------------------
create table if not exists public.settings (
  id                uuid primary key,
  user_id           uuid not null default auth.uid(),
  key               text not null,
  value             text,
  updated_at        timestamptz not null,
  deleted           boolean not null default false,
  server_updated_at timestamptz not null default now(),
  unique (user_id, key)
);

alter table public.settings enable row level security;

drop trigger if exists settings_row on public.settings;
create trigger settings_row
  before update on public.settings
  for each row execute function ruby_study_row();

drop policy if exists "settings own rows" on public.settings;
create policy "settings own rows" on public.settings
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- subjects
-- ---------------------------------------------------------------------------
create table if not exists public.subjects (
  id                uuid primary key,
  user_id           uuid not null default auth.uid(),
  name              text not null,
  exam_date         date,
  updated_at        timestamptz not null,
  deleted           boolean not null default false,
  server_updated_at timestamptz not null default now()
);

alter table public.subjects enable row level security;

drop trigger if exists subjects_row on public.subjects;
create trigger subjects_row
  before update on public.subjects
  for each row execute function ruby_study_row();

drop policy if exists "subjects own rows" on public.subjects;
create policy "subjects own rows" on public.subjects
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- chapters  (push order in sync: subjects -> chapters -> errors, due to FKs)
-- ---------------------------------------------------------------------------
create table if not exists public.chapters (
  id                uuid primary key,
  user_id           uuid not null default auth.uid(),
  subject_id        uuid not null references public.subjects (id),
  name              text not null,
  marks_weightage   double precision,
  strength          text,
  one_shot_done     boolean not null default false,
  notes_done        boolean not null default false,
  pyq_score         double precision,
  pyq_correct       integer,
  pyq_total         integer,
  last_revised      date,
  updated_at        timestamptz not null,
  deleted           boolean not null default false,
  server_updated_at timestamptz not null default now()
);

create index if not exists chapters_subject_idx on public.chapters (subject_id);

alter table public.chapters enable row level security;

drop trigger if exists chapters_row on public.chapters;
create trigger chapters_row
  before update on public.chapters
  for each row execute function ruby_study_row();

drop policy if exists "chapters own rows" on public.chapters;
create policy "chapters own rows" on public.chapters
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- errors
-- ---------------------------------------------------------------------------
create table if not exists public.errors (
  id                uuid primary key,
  user_id           uuid not null default auth.uid(),
  chapter_id        uuid references public.chapters (id),
  question          text,
  why_wrong         text,
  correct_method    text,
  updated_at        timestamptz not null,
  deleted           boolean not null default false,
  server_updated_at timestamptz not null default now()
);

create index if not exists errors_chapter_idx on public.errors (chapter_id);

alter table public.errors enable row level security;

drop trigger if exists errors_row on public.errors;
create trigger errors_row
  before update on public.errors
  for each row execute function ruby_study_row();

drop policy if exists "errors own rows" on public.errors;
create policy "errors own rows" on public.errors
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
