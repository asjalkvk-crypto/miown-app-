-- Adds "notify me about this debt's due date" tracking, so the existing
-- background cron (app/api/cron/reminders) can also remind about debts —
-- same push mechanism already used for events and daily plans.

alter table public.debts add column if not exists remind boolean not null default true;
alter table public.debts add column if not exists notified_day_before boolean not null default false;
alter table public.debts add column if not exists notified_due boolean not null default false;
