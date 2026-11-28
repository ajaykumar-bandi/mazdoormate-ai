create table if not exists public.user_ledgers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  updated_at timestamptz not null default now()
);

alter table public.user_ledgers enable row level security;

revoke all on public.user_ledgers from anon, authenticated;
grant select, insert, update, delete on public.user_ledgers to authenticated;

drop policy if exists "Users manage their own ledger backup" on public.user_ledgers;
create policy "Users manage their own ledger backup"
  on public.user_ledgers
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
