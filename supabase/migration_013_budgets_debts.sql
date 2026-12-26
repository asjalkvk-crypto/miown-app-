-- Per-category monthly budgets, plus debt tracking (loans/EMIs, money you owe,
-- and money owed to you). Plain tables + RLS, same "own rows only" pattern as
-- every other table in the app — no new infrastructure, no paid services.

create table if not exists public.budget_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null,
  monthly_limit numeric not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, category)
);

create table if not exists public.debts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  direction text not null check (direction in ('owe', 'owed')), -- 'owe' = I owe this; 'owed' = owed to me
  party_name text not null,
  principal_amount numeric not null,
  interest_rate numeric,         -- annual %, optional
  due_date date,                 -- optional
  notes text not null default '',
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.debt_payments (
  id uuid primary key default gen_random_uuid(),
  debt_id uuid not null references public.debts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  amount numeric not null,
  payment_date date not null default current_date,
  note text not null default '',
  created_at timestamptz not null default now()
);

alter table public.budget_categories enable row level security;
alter table public.debts enable row level security;
alter table public.debt_payments enable row level security;

do $$
declare t text;
begin
  foreach t in array array['budget_categories', 'debts', 'debt_payments']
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
