-- Controle Financeiro: migração ADITIVA. Todas as tabelas novas usam o prefixo fc_,
-- então nada do que já existe no projeto é alterado ou removido.
create table if not exists public.fc_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  kind text not null check (kind in ('income','expense')),
  color text not null default '#2F9E83',
  unique (user_id, name)
);
create table if not exists public.fc_bank_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  item_id text not null,
  institution text,
  status text not null default 'connected',
  last_sync_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, item_id)
);
create table if not exists public.fc_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  connection_id uuid references public.fc_bank_connections(id) on delete set null,
  external_id text,
  description text not null,
  amount numeric(14,2) not null check (amount >= 0),
  type text not null check (type in ('income','expense')),
  date date not null,
  status text not null default 'paid' check (status in ('paid','pending')),
  category_id uuid references public.fc_categories(id) on delete set null,
  is_transfer boolean not null default false,
  source text not null default 'manual' check (source in ('manual','bank','assistant')),
  created_at timestamptz not null default now(),
  unique (user_id, external_id)
);
create index if not exists fc_tx_user_date on public.fc_transactions (user_id, date desc);
create table if not exists public.fc_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  target_amount numeric(14,2) not null check (target_amount > 0),
  current_amount numeric(14,2) not null default 0,
  deadline date,
  created_at timestamptz not null default now()
);
create table if not exists public.fc_budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  category_id uuid not null references public.fc_categories(id) on delete cascade,
  month date not null, -- sempre o dia 1 do mês
  limit_amount numeric(14,2) not null check (limit_amount > 0),
  unique (user_id, category_id, month)
);
create table if not exists public.fc_sync_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  connection_id uuid references public.fc_bank_connections(id) on delete cascade,
  started_at timestamptz not null default now(),
  status text not null default 'running',
  imported int not null default 0,
  message text
);

alter table public.fc_categories enable row level security;
alter table public.fc_bank_connections enable row level security;
alter table public.fc_transactions enable row level security;
alter table public.fc_goals enable row level security;
alter table public.fc_budgets enable row level security;
alter table public.fc_sync_logs enable row level security;

do $$ declare t text; begin
  foreach t in array array['fc_categories','fc_transactions','fc_goals','fc_budgets'] loop
    execute format('drop policy if exists "own_all" on public.%I', t);
    execute format('create policy "own_all" on public.%I for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
  end loop;
  -- conexões e logs: o usuário só lê; escrita é feita pelas Functions (service role)
  foreach t in array array['fc_bank_connections','fc_sync_logs'] loop
    execute format('drop policy if exists "own_read" on public.%I', t);
    execute format('create policy "own_read" on public.%I for select to authenticated using (auth.uid() = user_id)', t);
  end loop;
end $$;

create or replace function public.fc_seed_defaults() returns void
language sql security invoker as $$
  insert into public.fc_categories (user_id, name, kind, color)
  select auth.uid(), v.n, v.k, v.c from (values
    ('Alimentação','expense','#B8892B'),('Transporte','expense','#0E4D5C'),('Moradia','expense','#6B5B95'),
    ('Saúde','expense','#2F9E83'),('Lazer','expense','#C2603F'),('Educação','expense','#3E7CB1'),
    ('Compras','expense','#8A6D3B'),('Outros','expense','#7A8790'),
    ('Salário','income','#2F9E83'),('Outras receitas','income','#3E7CB1')
  ) as v(n,k,c) on conflict do nothing;
$$;
