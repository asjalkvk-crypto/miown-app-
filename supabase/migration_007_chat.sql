-- Group chat + 1:1 chat: contacts (phone-number based, like saved phone contacts),
-- chats, messages with reply/edit/delete-for-everyone/media attachments,
-- read receipts, and realtime delivery. Typing indicators and call signaling
-- use ephemeral Supabase Realtime broadcast channels, so they need no tables.
-- Safe to re-run.

-- 1. Let people be found by phone number (optional, user sets it themselves).
alter table public.profiles add column if not exists phone_number text;

-- 2. Connections: you must both agree (accept) before any chat can exist.
create table if not exists public.connections (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users(id) on delete cascade,
  addressee_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending', -- 'pending' | 'accepted'
  created_at timestamptz not null default now(),
  unique (requester_id, addressee_id),
  check (requester_id <> addressee_id)
);
alter table public.connections enable row level security;

drop policy if exists "connections_select" on public.connections;
create policy "connections_select" on public.connections for select
  using (auth.uid() = requester_id or auth.uid() = addressee_id);
drop policy if exists "connections_insert" on public.connections;
create policy "connections_insert" on public.connections for insert
  with check (auth.uid() = requester_id);
drop policy if exists "connections_update" on public.connections;
create policy "connections_update" on public.connections for update
  using (auth.uid() = addressee_id or auth.uid() = requester_id)
  with check (auth.uid() = addressee_id or auth.uid() = requester_id);
drop policy if exists "connections_delete" on public.connections;
create policy "connections_delete" on public.connections for delete
  using (auth.uid() = requester_id or auth.uid() = addressee_id);

-- 3. Chats (1:1 or group) and their members.
create table if not exists public.chats (
  id uuid primary key default gen_random_uuid(),
  is_group boolean not null default false,
  name text not null default '',
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.chats enable row level security;

create table if not exists public.chat_members (
  chat_id uuid not null references public.chats(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (chat_id, user_id)
);
alter table public.chat_members enable row level security;

-- security-definer helpers (avoid RLS self-recursion, and let us expose just
-- enough cross-user data: names/avatars of people you're actually chatting with).
create or replace function public.is_chat_member(_chat_id uuid, _user_id uuid)
returns boolean language sql security definer stable as $$
  select exists(select 1 from public.chat_members where chat_id = _chat_id and user_id = _user_id);
$$;

drop policy if exists "chats_select" on public.chats;
create policy "chats_select" on public.chats for select
  using (public.is_chat_member(id, auth.uid()));
drop policy if exists "chats_insert" on public.chats;
create policy "chats_insert" on public.chats for insert
  with check (auth.uid() = created_by);

drop policy if exists "chat_members_select" on public.chat_members;
create policy "chat_members_select" on public.chat_members for select
  using (public.is_chat_member(chat_id, auth.uid()));
drop policy if exists "chat_members_insert" on public.chat_members;
create policy "chat_members_insert" on public.chat_members for insert
  with check (
    user_id = auth.uid()
    or (
      exists (select 1 from public.chats c where c.id = chat_id and c.created_by = auth.uid())
      and exists (
        select 1 from public.connections conn
        where conn.status = 'accepted'
          and ((conn.requester_id = auth.uid() and conn.addressee_id = user_id)
            or (conn.addressee_id = auth.uid() and conn.requester_id = user_id))
      )
    )
  );
drop policy if exists "chat_members_delete" on public.chat_members;
create policy "chat_members_delete" on public.chat_members for delete
  using (user_id = auth.uid());

-- 4. Messages: text, image or voice-note, with reply/edit/delete-for-everyone.
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.chats(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'text', -- 'text' | 'image' | 'audio'
  body text not null default '',
  media_path text,
  reply_to uuid references public.messages(id) on delete set null,
  edited_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.messages enable row level security;

drop policy if exists "messages_select" on public.messages;
create policy "messages_select" on public.messages for select
  using (public.is_chat_member(chat_id, auth.uid()));
drop policy if exists "messages_insert" on public.messages;
create policy "messages_insert" on public.messages for insert
  with check (sender_id = auth.uid() and public.is_chat_member(chat_id, auth.uid()));
drop policy if exists "messages_update" on public.messages;
create policy "messages_update" on public.messages for update
  using (sender_id = auth.uid())
  with check (sender_id = auth.uid());

-- 5. Read receipts.
create table if not exists public.message_reads (
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (message_id, user_id)
);
alter table public.message_reads enable row level security;

create or replace function public.can_access_message(_message_id uuid, _user_id uuid)
returns boolean language sql security definer stable as $$
  select exists(
    select 1 from public.messages m
    where m.id = _message_id and public.is_chat_member(m.chat_id, _user_id)
  );
$$;

drop policy if exists "message_reads_select" on public.message_reads;
create policy "message_reads_select" on public.message_reads for select
  using (public.can_access_message(message_id, auth.uid()));
drop policy if exists "message_reads_insert" on public.message_reads;
create policy "message_reads_insert" on public.message_reads for insert
  with check (user_id = auth.uid() and public.can_access_message(message_id, auth.uid()));

-- 6. Look up a contact by exact phone number without exposing the whole
--    profiles table (mirrors "search your saved phone contact's name").
create or replace function public.find_user_by_phone(_phone text)
returns table(id uuid, name text, avatar_url text) language sql security definer stable as $$
  select id, name, avatar_url from public.profiles where phone_number = _phone limit 1;
$$;

-- names/avatars of everyone in a chat you belong to.
create or replace function public.chat_member_profiles(_chat_id uuid)
returns table(id uuid, name text, avatar_url text) language sql security definer stable as $$
  select p.id, p.name, p.avatar_url
  from public.profiles p
  join public.chat_members cm on cm.user_id = p.id
  where cm.chat_id = _chat_id and public.is_chat_member(_chat_id, auth.uid());
$$;

-- your connections, with the other person's name/avatar attached.
create or replace function public.my_connections()
returns table(connection_id uuid, other_id uuid, other_name text, other_avatar text, status text, i_am_requester boolean)
language sql security definer stable as $$
  select c.id,
    case when c.requester_id = auth.uid() then c.addressee_id else c.requester_id end as other_id,
    p.name, p.avatar_url, c.status,
    (c.requester_id = auth.uid())
  from public.connections c
  join public.profiles p
    on p.id = (case when c.requester_id = auth.uid() then c.addressee_id else c.requester_id end)
  where c.requester_id = auth.uid() or c.addressee_id = auth.uid();
$$;

-- 7. Storage for photo/voice-note attachments: private bucket, chat-member only.
insert into storage.buckets (id, name, public)
  values ('chat-media', 'chat-media', false)
  on conflict (id) do nothing;

drop policy if exists "chat_media_select" on storage.objects;
create policy "chat_media_select" on storage.objects for select
  using (bucket_id = 'chat-media' and public.is_chat_member(((storage.foldername(name))[1])::uuid, auth.uid()));
drop policy if exists "chat_media_insert" on storage.objects;
create policy "chat_media_insert" on storage.objects for insert
  with check (bucket_id = 'chat-media' and public.is_chat_member(((storage.foldername(name))[1])::uuid, auth.uid()));
drop policy if exists "chat_media_delete" on storage.objects;
create policy "chat_media_delete" on storage.objects for delete
  using (bucket_id = 'chat-media' and owner = auth.uid());

-- 8. Realtime delivery for messages and read receipts.
do $$ begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null;
end $$;
do $$ begin
  alter publication supabase_realtime add table public.message_reads;
exception when duplicate_object then null;
end $$;
