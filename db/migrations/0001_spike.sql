-- Phase 1 login spike: a minimal table to prove Neon Auth + Data API + RLS.
-- Idempotent, so re-running is safe.
--
-- Apply with:
--   neon psql production --project-id crimson-sound-70359660 -- -f db/migrations/0001_spike.sql

create table if not exists public.spike_ping (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  note text,
  created_at timestamptz not null default now()
);

alter table public.spike_ping enable row level security;

drop policy if exists "spike_ping own rows" on public.spike_ping;
create policy "spike_ping own rows" on public.spike_ping
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
