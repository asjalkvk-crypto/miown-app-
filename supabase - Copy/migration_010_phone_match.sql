-- Fixes "can't find friend by number" caused by exact-text phone matching:
-- one person's number saved as "917306100195" and another typing
-- "+91 7306 100195" never matched. This makes the lookup match on the
-- last 10 digits only, ignoring +, spaces, dashes and leading country code,
-- so any formatting either person used will find each other.
-- Safe to re-run.

create or replace function public.find_user_by_phone(_phone text)
returns table(id uuid, name text, avatar_url text) language sql security definer stable as $$
  select id, name, avatar_url
  from public.profiles
  where phone_number is not null
    and length(regexp_replace(phone_number, '\D', '', 'g')) >= 10
    and length(regexp_replace(_phone, '\D', '', 'g')) >= 10
    and right(regexp_replace(phone_number, '\D', '', 'g'), 10)
      = right(regexp_replace(_phone, '\D', '', 'g'), 10)
  limit 1;
$$;
