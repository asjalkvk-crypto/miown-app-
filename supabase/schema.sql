-- MIOWN public v1 — database schema + Row Level Security (RLS)
-- Run this once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
-- Safe to re-run: every statement is written to not fail on a second run.

-- ============================================================
-- 1. USER DATA TABLES (v1 core features)
-- Every table below has RLS enabled so a user can only ever see
-- or change their OWN rows. This is enforced by the database
-- itself, not by the app's code, so it holds even if a bug in
-- the frontend tried to ask for someone else's data.
-- ============================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  tagline text not null default '',
  focus text[] not null default '{}',
  budget numeric not null default 0,
  lock_hash text,
  status text not null default 'active', -- 'active' | 'suspended' (founder-controlled)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default '',
  body text not null default '',
  people text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default '',
  event_date date not null,
  event_time text,
  location text,
  people text[] not null default '{}',
  remind boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null,
  caption text not null default '',
  photo_date date not null default current_date,
  created_at timestamptz not null default now()
);

create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  action text not null default 'Daily',
  span text not null default '30day', -- '30day' | '1year'
  start_date date not null default current_date,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.goal_ticks (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.goals(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  tick_date date not null,
  created_at timestamptz not null default now(),
  unique (goal_id, tick_date)
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount numeric not null,
  category text not null default 'Other',
  note text not null default '',
  method text not null default '',
  kind text not null default 'expense', -- 'expense' | 'income'
  txn_date date not null default current_date,
  created_at timestamptz not null default now()
);

create table if not exists public.day_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  mood smallint,
  screen_hours numeric,
  created_at timestamptz not null default now(),
  unique (user_id, day)
);

create table if not exists public.quick_replies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  app text not null default 'WhatsApp', -- 'WhatsApp' | 'Instagram' | 'Gmail'
  text text not null,
  created_at timestamptz not null default now()
);

-- ============================================================
-- 2. FOUNDER / PLATFORM TABLES
-- These are readable by every signed-in user (so the app can show
-- announcements, feature flags, branding) but writable ONLY by a
-- founder — enforced below by checking the admin_users table, never
-- by anything the browser sends.
-- ============================================================

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'founder' check (role in ('founder','admin')),
  created_at timestamptz not null default now()
);
-- NOTE: on purpose, there are no RLS policies below that let any user
-- INSERT/UPDATE/DELETE this table. The only way to become a founder is
-- the one-time manual step in DEPLOY.md (via the Supabase dashboard).
-- This is what "never trust a role supplied by the browser" means in practice.

create table if not exists public.app_settings (
  id boolean primary key default true check (id), -- always exactly one row
  app_name text not null default 'MIOWN',
  logo_url text,
  theme jsonb not null default '{}'::jsonb,
  welcome_message text not null default 'Your life, your way.',
  maintenance_mode boolean not null default false,
  maintenance_message text not null default 'MIOWN is briefly down for maintenance. Back soon.',
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);
insert into public.app_settings (id) values (true) on conflict (id) do nothing;

create table if not exists public.feature_flags (
  key text primary key,
  enabled boolean not null default false,
  rollout_percent smallint not null default 100 check (rollout_percent between 0 and 100),
  description text not null default '',
  updated_at timestamptz not null default now()
);
-- Seed rows for features NOT in v1, OFF by default. The app checks these
-- before rendering any nav entry for them, so turning one on later needs
-- no code change or redeploy — just flip it true here once it's built.
insert into public.feature_flags (key, enabled, description) values
  ('ai_coach', false, 'AI daily briefing on Home (needs an Anthropic API key wired in before enabling)'),
  ('team_spaces', false, 'Shared meeting notes + live chat with a partner or team'),
  ('discover', false, 'AI-written daily idea feed + voice journal'),
  ('play', false, 'Daily puzzle, momentum points, quick-match game')
on conflict (key) do nothing;

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  published boolean not null default false,
  audience text not null default 'all',
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

-- ============================================================
-- 3. ENABLE ROW LEVEL SECURITY
-- ============================================================
alter table public.profiles enable row level security;
alter table public.notes enable row level security;
alter table public.events enable row level security;
alter table public.photos enable row level security;
alter table public.goals enable row level security;
alter table public.goal_ticks enable row level security;
alter table public.transactions enable row level security;
alter table public.day_checkins enable row level security;
alter table public.quick_replies enable row level security;
alter table public.admin_users enable row level security;
alter table public.app_settings enable row level security;
alter table public.feature_flags enable row level security;
alter table public.announcements enable row level security;

-- Helper: is the current logged-in user a founder/admin?
create or replace function public.is_founder()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.admin_users where user_id = auth.uid()
  );
$$;

-- ---- profiles: a user can only see/change their own row ----
drop policy if exists "own profile select" on public.profiles;
create policy "own profile select" on public.profiles for select using (auth.uid() = id or public.is_founder());
drop policy if exists "own profile upsert" on public.profiles;
create policy "own profile upsert" on public.profiles for insert with check (auth.uid() = id);
drop policy if exists "own profile update" on public.profiles;
create policy "own profile update" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
-- Deliberately NO blanket "founder can update any profile" policy: a founder
-- must not be able to edit another user's name, tagline, budget or any other
-- personal field. The one thing a founder can change about someone else's
-- account — suspending/reactivating it — goes through the narrow function
-- below instead, which touches only the "status" column and nothing else.
drop policy if exists "founder can update any profile" on public.profiles;

create or replace function public.set_user_status(target_user_id uuid, new_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_founder() then
    raise exception 'Only a founder can change account status';
  end if;
  if new_status not in ('active','suspended') then
    raise exception 'Invalid status';
  end if;
  update public.profiles set status = new_status, updated_at = now() where id = target_user_id;
end;
$$;
revoke all on function public.set_user_status(uuid, text) from public;
grant execute on function public.set_user_status(uuid, text) to authenticated;

-- ---- generic per-user tables: own rows only, no founder override ----
-- (keeps the founder's promise: platform control, not a backdoor into private content)
do $$
declare t text;
begin
  foreach t in array array['notes','events','photos','goals','goal_ticks','transactions','day_checkins','quick_replies']
  loop
    execute format('drop policy if exists "own rows select" on public.%I', t);
    execute format('create policy "own rows select" on public.%I for select using (auth.uid() = user_id)', t);
    execute format('drop policy if exists "own rows insert" on public.%I', t);
    execute format('create policy "own rows insert" on public.%I for insert with check (auth.uid() = user_id)', t);
    execute format('drop policy if exists "own rows update" on public.%I', t);
    execute format('create policy "own rows update" on public.%I for update using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
    execute format('drop policy if exists "own rows delete" on public.%I', t);
    execute format('create policy "own rows delete" on public.%I for delete using (auth.uid() = user_id)', t);
  end loop;
end $$;

-- ---- admin_users: visible only to founders (no insert/update/delete policy at all:
-- only changeable from the Supabase dashboard / SQL editor, by design) ----
drop policy if exists "founders can see admin list" on public.admin_users;
create policy "founders can see admin list" on public.admin_users for select using (public.is_founder());

-- ---- app_settings / feature_flags / announcements: everyone signed in can read,
-- only a founder can write ----
drop policy if exists "everyone reads app settings" on public.app_settings;
create policy "everyone reads app settings" on public.app_settings for select using (auth.role() = 'authenticated');
drop policy if exists "founder updates app settings" on public.app_settings;
create policy "founder updates app settings" on public.app_settings for update using (public.is_founder());

drop policy if exists "everyone reads feature flags" on public.feature_flags;
create policy "everyone reads feature flags" on public.feature_flags for select using (auth.role() = 'authenticated');
drop policy if exists "founder writes feature flags" on public.feature_flags;
create policy "founder writes feature flags" on public.feature_flags for all using (public.is_founder()) with check (public.is_founder());

drop policy if exists "everyone reads published announcements" on public.announcements;
create policy "everyone reads published announcements" on public.announcements for select using (published = true or public.is_founder());
drop policy if exists "founder writes announcements" on public.announcements;
create policy "founder writes announcements" on public.announcements for all using (public.is_founder()) with check (public.is_founder());

-- ============================================================
-- 4. STORAGE (photos)
-- Run once; Supabase Storage bucket + policies for private per-user photos.
-- Each user's files live under a folder named with their own user id,
-- e.g. "11111111-.../my-photo.jpg" — the policies below only allow a
-- user to touch files inside their own folder.
-- ============================================================
insert into storage.buckets (id, name, public)
values ('photos', 'photos', false)
on conflict (id) do nothing;

drop policy if exists "own photo folder select" on storage.objects;
create policy "own photo folder select" on storage.objects for select
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "own photo folder insert" on storage.objects;
create policy "own photo folder insert" on storage.objects for insert
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "own photo folder delete" on storage.objects;
create policy "own photo folder delete" on storage.objects for delete
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- ============================================================
-- 5. AUTO-CREATE A PROFILE ROW WHEN SOMEONE SIGNS UP
-- ============================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name) values (new.id, coalesce(new.raw_user_meta_data->>'name', ''));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
