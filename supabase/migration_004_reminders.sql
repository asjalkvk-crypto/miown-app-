-- MIOWN public v1 — Migration 004: event + daily plan reminders
-- Run this in the Supabase SQL Editor AFTER migration_003 has run. Safe to re-run.

alter table public.events add column if not exists notified boolean not null default false;
alter table public.goals add column if not exists remind_time text; -- e.g. '09:00', local to the browser's clock
alter table public.goals add column if not exists last_notified_date date;
