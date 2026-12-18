-- MIOWN public v1 — Migration 003: profile photo, reading notes
-- Run this in the Supabase SQL Editor AFTER migration_002_library.sql has run.
-- Safe to re-run.

-- ============================================================
-- 1. PROFILE PHOTO
-- ============================================================
alter table public.profiles add column if not exists avatar_url text;

insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

drop policy if exists "everyone reads avatars" on storage.objects;
create policy "everyone reads avatars" on storage.objects for select
  using (bucket_id = 'avatars');

-- each user can only manage files inside a folder named with their own user id,
-- e.g. "11111111-.../avatar.jpg" — this keeps one user from overwriting another's photo
drop policy if exists "users manage own avatar" on storage.objects;
create policy "users manage own avatar" on storage.objects for all
  using (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1])
  with check (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]);

-- ============================================================
-- 2. READING NOTES — lines/quotes a user marks while reading a library book
-- ============================================================
create table if not exists public.library_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  book_id uuid references public.library_books(id) on delete cascade,
  book_title text not null,
  quote text not null,
  created_at timestamptz not null default now()
);

alter table public.library_notes enable row level security;

drop policy if exists "own notes select" on public.library_notes;
create policy "own notes select" on public.library_notes for select using (auth.uid() = user_id);
drop policy if exists "own notes insert" on public.library_notes;
create policy "own notes insert" on public.library_notes for insert with check (auth.uid() = user_id);
drop policy if exists "own notes update" on public.library_notes;
create policy "own notes update" on public.library_notes for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "own notes delete" on public.library_notes;
create policy "own notes delete" on public.library_notes for delete using (auth.uid() = user_id);
