-- MIOWN public v1 — Migration 005: mini-game best scores
-- Run after migration_004_reminders.sql (or the combined script). Safe to re-run.

create table if not exists public.game_scores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  game text not null check (game in ('memory','tictactoe','quiz','reflex','scramble')),
  score int not null,
  created_at timestamptz not null default now()
);

alter table public.game_scores enable row level security;

drop policy if exists "own scores select" on public.game_scores;
create policy "own scores select" on public.game_scores for select using (auth.uid() = user_id);
drop policy if exists "own scores insert" on public.game_scores;
create policy "own scores insert" on public.game_scores for insert with check (auth.uid() = user_id);
