-- Adds a "remind 1 day before" option and simple repeating events.
-- Run this once in the Supabase SQL Editor (same place you ran the earlier migrations).

alter table public.events add column if not exists remind_day_before boolean not null default false;
alter table public.events add column if not exists notified_day_before boolean not null default false;
alter table public.events add column if not exists repeat_freq text not null default 'none'; -- 'none' | 'daily' | 'weekly' | 'monthly'
