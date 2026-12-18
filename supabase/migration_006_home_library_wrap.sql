-- Batch A/B: per-user book progress/favorites for the redesigned Library,
-- used by the Home hero card's % + insight line (no new tables needed there —
-- it reads existing goals/goal_ticks/notes/photos/transactions) and by the
-- new Monthly Wrap screen. Safe to re-run.

create table if not exists public.library_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  book_id uuid not null references public.library_books(id) on delete cascade,
  status text not null default 'unread', -- 'unread' | 'reading' | 'finished'
  favorite boolean not null default false,
  last_opened_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, book_id)
);

alter table public.library_progress enable row level security;

drop policy if exists "library_progress_own" on public.library_progress;
create policy "library_progress_own" on public.library_progress
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
