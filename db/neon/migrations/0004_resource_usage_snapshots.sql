-- Additive migration. Apply to the existing control database, not every standby.
create table if not exists public.resource_usage_snapshots (
  kind text not null check (kind in ('database','storage')),
  slot smallint not null check (slot between 1 and 21),
  bucket timestamptz not null,
  checked_at timestamptz not null,
  reading jsonb not null check (jsonb_typeof(reading) = 'object'),
  primary key (kind, slot, bucket)
);
create index if not exists resource_usage_checked_idx on public.resource_usage_snapshots (kind, slot, checked_at desc);
alter table public.resource_usage_snapshots enable row level security;
revoke all on public.resource_usage_snapshots from public;
