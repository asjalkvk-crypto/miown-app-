-- Starting a new 1:1 chat or group failed silently: right after creating a
-- row in "chats", the app immediately reads it back, but the chats_select
-- rule only allowed people already listed in chat_members — and the creator
-- hasn't been added there yet (that's the very next step). Letting the
-- creator see a chat they just made, even before chat_members catches up,
-- fixes "tap Start and nothing happens". Safe to re-run.
drop policy if exists "chats_select" on public.chats;
create policy "chats_select" on public.chats for select
  using (public.is_chat_member(id, auth.uid()) or created_by = auth.uid());
