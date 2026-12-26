-- Shareable invite links to connect with friends, instead of typing a phone
-- number. Each person gets a short, stable invite code; sharing
-- miown-live.vercel.app/invite/<code> with a friend and having them tap
-- "Connect" instantly links both accounts (no pending/accept step, and no
-- duplicate-request errors if you're already connected). Safe to re-run.

-- 1. Give every profile room for a short invite code (generated on demand).
alter table public.profiles add column if not exists invite_code text unique;

-- 2. Get-or-create the caller's own invite code.
create or replace function public.ensure_invite_code()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  _code text;
  _uid uuid := auth.uid();
begin
  if _uid is null then
    raise exception 'Not signed in';
  end if;
  select invite_code into _code from public.profiles where id = _uid;
  if _code is not null then
    return _code;
  end if;
  loop
    _code := substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
    begin
      update public.profiles set invite_code = _code where id = _uid;
      exit;
    exception when unique_violation then
      -- extremely unlikely collision; loop and try a fresh code
      null;
    end;
  end loop;
  return _code;
end;
$$;

-- 3. Look up the public name/avatar behind an invite code (safe, read-only;
--    exposes nothing but what's already shown to any accepted contact).
create or replace function public.find_user_by_invite_code(_code text)
returns table(id uuid, name text, avatar_url text)
language sql
security definer
set search_path = public
as $$
  select p.id, p.name, p.avatar_url
  from public.profiles p
  where p.invite_code = _code;
$$;

-- 4. Accept an invite: creates an already-accepted connection (clicking the
--    link is the other person's consent), auto-accepts a stale pending
--    request in either direction instead of erroring, and is a safe no-op
--    if you're already connected.
create or replace function public.accept_invite(_code text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  _owner uuid;
  _me uuid := auth.uid();
  _existing public.connections%rowtype;
begin
  if _me is null then
    raise exception 'Not signed in';
  end if;
  select id into _owner from public.profiles where invite_code = _code;
  if _owner is null then
    return 'not_found';
  end if;
  if _owner = _me then
    return 'self';
  end if;

  select * into _existing from public.connections
    where (requester_id = _me and addressee_id = _owner)
       or (requester_id = _owner and addressee_id = _me)
    limit 1;

  if found then
    if _existing.status = 'accepted' then
      return 'already_connected';
    end if;
    update public.connections set status = 'accepted' where id = _existing.id;
    return 'connected';
  end if;

  insert into public.connections (requester_id, addressee_id, status)
  values (_me, _owner, 'accepted');
  return 'connected';
end;
$$;

grant execute on function public.ensure_invite_code() to authenticated;
grant execute on function public.find_user_by_invite_code(text) to authenticated;
grant execute on function public.accept_invite(text) to authenticated;
