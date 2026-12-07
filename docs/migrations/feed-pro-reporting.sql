create table if not exists public.profile_reports(id uuid primary key default gen_random_uuid(), reporter_id uuid references public.profiles(id) on delete set null, target_id uuid references public.profiles(id) on delete set null, reason text not null check(reason in ('spam','harassment','impersonation','hate','violence','sexual_content','other')), details text not null default '' check(char_length(details)<=500), status text not null default 'pending' check(status in ('pending','reviewed','dismissed')), created_at timestamptz not null default now(), reviewed_at timestamptz, reviewed_by uuid references public.profiles(id) on delete set null, unique(reporter_id,target_id),check(reporter_id<>target_id));

revoke all on public.profile_reports from public;

create index if not exists profile_reports_queue_idx on public.profile_reports(status,created_at desc,id desc);

create index if not exists posts_published_feed_cursor_idx on public.posts(created_at desc,id desc) where status='published';

create index if not exists posts_published_author_cursor_idx on public.posts(author_id,created_at desc,id desc) where status='published';

create index if not exists reposts_feed_cursor_idx on public.reposts(created_at desc,id desc);

create or replace function public.submit_profile_report(viewer uuid,target uuid,why text,notes text) returns boolean language plpgsql set search_path=public as $$
declare changed integer;
begin
 insert into public.profile_reports(reporter_id,target_id,reason,details)
 select viewer,p.id,why,notes from public.profiles p where p.id=target and viewer is not null and viewer<>p.id and exists(select 1 from public.profiles where id=viewer)
 on conflict(reporter_id,target_id) do nothing;
 get diagnostics changed=row_count;
 return changed=1;
end $$;

revoke execute on function public.submit_profile_report(uuid,uuid,text,text) from public;
