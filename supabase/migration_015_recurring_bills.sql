create table if not exists public.recurring_bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  amount numeric not null check (amount > 0),
  due_day int not null check (due_day between 1 and 31),
  last_paid_month text,
  created_at timestamptz not null default now()
);
alter table public.recurring_bills enable row level security;
drop policy if exists "own bills" on public.recurring_bills;
create policy "own bills" on public.recurring_bills
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.recurring_bills to authenticated;
