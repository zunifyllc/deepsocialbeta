-- Only explicitly provisioned platform-owned pages may appear in password setup.
create table if not exists public.managed_page_accounts (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  email text unique not null check (email ~ '^[a-z0-9_]+@zunify[.]site$'),
  created_at timestamptz not null default now()
);
alter table public.managed_page_accounts enable row level security;
revoke all on public.managed_page_accounts from public;
