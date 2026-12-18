-- MIOWN public v1 — Migration 003: Profile photo
-- Run this in the Supabase SQL Editor. Safe to re-run.

alter table public.profiles add column if not exists avatar_url text;

insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

-- Anyone signed in can see avatars (public bucket + authenticated read),
-- but a user can only upload/replace/delete a file inside their OWN folder
-- (we store each photo at "<user id>/avatar.<ext>").
drop policy if exists "signed in users read avatars" on storage.objects;
create policy "signed in users read avatars" on storage.objects for select
  using (bucket_id = 'avatars' and auth.role() = 'authenticated');

drop policy if exists "users manage own avatar" on storage.objects;
create policy "users manage own avatar" on storage.objects for all
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
