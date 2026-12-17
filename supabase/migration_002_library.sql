-- MIOWN public v1 — Migration 002: Library (books, cafe music, curated links)
-- Run this in the Supabase SQL Editor AFTER the original schema.sql has already
-- been run once. Safe to re-run: every statement avoids failing on a second run.

-- ============================================================
-- 1. TABLES
-- ============================================================

create table if not exists public.library_books (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  author text not null default '',
  category text not null default 'Classic',
  cover_url text,
  source_url text not null, -- where to read/download it (e.g. a Project Gutenberg page)
  added_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.library_tracks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  artist text not null default '',
  storage_path text, -- set when the founder uploaded a file to the "library" bucket
  audio_url text,     -- set when the founder linked an external, already-licensed file instead
  added_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  constraint library_tracks_has_source check (storage_path is not null or audio_url is not null)
);

create table if not exists public.library_links (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  url text not null,
  category text not null default 'Other'
    check (category in ('Content Creation','Business','Sports','Politics','Religion','Entertainment','Other')),
  description text not null default '',
  added_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

-- ============================================================
-- 2. ROW LEVEL SECURITY
-- Everyone signed in can read the Library (it's shared, curated content).
-- Only the founder can add, edit or remove items in it.
-- ============================================================
alter table public.library_books enable row level security;
alter table public.library_tracks enable row level security;
alter table public.library_links enable row level security;

drop policy if exists "everyone reads library books" on public.library_books;
create policy "everyone reads library books" on public.library_books for select using (auth.role() = 'authenticated');
drop policy if exists "founder writes library books" on public.library_books;
create policy "founder writes library books" on public.library_books for all using (public.is_founder()) with check (public.is_founder());

drop policy if exists "everyone reads library tracks" on public.library_tracks;
create policy "everyone reads library tracks" on public.library_tracks for select using (auth.role() = 'authenticated');
drop policy if exists "founder writes library tracks" on public.library_tracks;
create policy "founder writes library tracks" on public.library_tracks for all using (public.is_founder()) with check (public.is_founder());

drop policy if exists "everyone reads library links" on public.library_links;
create policy "everyone reads library links" on public.library_links for select using (auth.role() = 'authenticated');
drop policy if exists "founder writes library links" on public.library_links;
create policy "founder writes library links" on public.library_links for all using (public.is_founder()) with check (public.is_founder());

-- ============================================================
-- 3. STORAGE — a "library" bucket for founder-uploaded music (or book files later).
-- Unlike the private "photos" bucket, this one is readable by anyone signed in
-- (it's shared content, not personal data), but only the founder can add/remove files.
-- ============================================================
insert into storage.buckets (id, name, public)
values ('library', 'library', true)
on conflict (id) do nothing;

drop policy if exists "signed in users read library files" on storage.objects;
create policy "signed in users read library files" on storage.objects for select
  using (bucket_id = 'library' and auth.role() = 'authenticated');
drop policy if exists "founder manages library files" on storage.objects;
create policy "founder manages library files" on storage.objects for all
  using (bucket_id = 'library' and public.is_founder())
  with check (bucket_id = 'library' and public.is_founder());

-- ============================================================
-- 4. FEATURE FLAG for the Library section (defaults ON — it's free and ready to use)
-- ============================================================
insert into public.feature_flags (key, enabled, description) values
  ('library', true, 'Books, cafe music and founder-curated links')
on conflict (key) do update set description = excluded.description;

-- ============================================================
-- 5. STARTER CONTENT
-- A small set of legally free, public-domain classics from Project Gutenberg
-- (linking to their official page — nothing is hosted on our side).
-- Delete or add to these any time from the Founder dashboard.
-- ============================================================
insert into public.library_books (title, author, category, source_url) values
  ('Pride and Prejudice', 'Jane Austen', 'Classic', 'https://www.gutenberg.org/ebooks/1342'),
  ('Frankenstein', 'Mary Shelley', 'Classic', 'https://www.gutenberg.org/ebooks/84'),
  ('Alice''s Adventures in Wonderland', 'Lewis Carroll', 'Classic', 'https://www.gutenberg.org/ebooks/11'),
  ('The Adventures of Sherlock Holmes', 'Arthur Conan Doyle', 'Classic', 'https://www.gutenberg.org/ebooks/1661'),
  ('A Tale of Two Cities', 'Charles Dickens', 'Classic', 'https://www.gutenberg.org/ebooks/98'),
  ('Dracula', 'Bram Stoker', 'Classic', 'https://www.gutenberg.org/ebooks/345'),
  ('Moby-Dick', 'Herman Melville', 'Classic', 'https://www.gutenberg.org/ebooks/2701'),
  ('The Picture of Dorian Gray', 'Oscar Wilde', 'Classic', 'https://www.gutenberg.org/ebooks/174'),
  ('The Adventures of Huckleberry Finn', 'Mark Twain', 'Classic', 'https://www.gutenberg.org/ebooks/76'),
  ('A Christmas Carol', 'Charles Dickens', 'Classic', 'https://www.gutenberg.org/ebooks/46')
on conflict do nothing;
