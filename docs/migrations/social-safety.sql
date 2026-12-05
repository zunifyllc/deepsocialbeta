-- Additive migration. Apply to preview and production before deploying.
create table if not exists public.social_rate_limits (
 user_id uuid not null references public.profiles(id) on delete cascade,
 action text not null check(action in ('post','message','conversation','follow','repost','like','poll','report')),
 window_start timestamptz not null default now(),
 hits integer not null check(hits>0),
 primary key(user_id,action)
);
create table if not exists public.social_suspensions (
 user_id uuid primary key references public.profiles(id) on delete cascade,
 active boolean not null default true,
 reason text not null check(char_length(reason) between 1 and 500),
 updated_at timestamptz not null default now(),
 updated_by uuid references public.profiles(id) on delete set null
);
create table if not exists public.moderation_audit_log (
 id uuid primary key default gen_random_uuid(),
 actor_id uuid references public.profiles(id) on delete set null,
 target_id uuid not null,
 action text not null check(action in ('suspend_social','restore_social','report_reviewed','report_dismissed')),
 reason text not null default '' check(char_length(reason)<=500),
 created_at timestamptz not null default now()
);
create index if not exists moderation_audit_created_idx on public.moderation_audit_log(created_at desc,id desc);
