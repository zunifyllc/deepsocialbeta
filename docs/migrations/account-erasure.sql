-- Operator-only erasure jobs. No production accounts are deleted by installing this migration.
create table if not exists public.account_erasure_jobs(
 user_id uuid primary key,
 state text not null default 'prepared' check(state in ('prepared','completed')),
 prepared_at timestamptz not null default now(),
 completed_at timestamptz
);
revoke all on public.account_erasure_jobs from public;
alter table public.account_deletion_requests drop constraint account_deletion_requests_status_check, add constraint account_deletion_requests_status_check check(status in ('pending','in_review','cancelled','processing'));

-- Initial conservative automation: cases with shared data or external media must be reviewed manually.
create or replace function public.account_erasure_blockers(target uuid) returns text[]
language sql stable set search_path=public as $$
 select array_remove(array[
 case when not exists(select 1 from public.profiles where id=target) then 'missing profile' end,
 case when not exists(select 1 from public.account_deletion_requests r join public.user_roles ur on ur.user_id=r.reviewed_by and ur.role='admin' where r.user_id=target and (r.status='in_review' or (r.status='processing' and exists(select 1 from public.account_erasure_jobs j where j.user_id=target and j.state='prepared'))) and r.reviewed_by<>target) then 'administrator review required' end,
 case when exists(select 1 from public.user_roles where user_id=target and role='admin') then 'administrator account' end,
 case when exists(select 1 from public.posts child join public.posts parent on parent.id=child.parent_post_id where parent.author_id=target and child.author_id<>target) then 'other authors replies' end,
 case when exists(select 1 from public.conversations where target=any(participants)) or exists(select 1 from public.messages where sender_id=target) then 'conversation retention review' end,
 case when exists(select 1 from public.media_assets where owner_id=target) or exists(select 1 from public.posts where author_id=target and cardinality(media_urls)>0) or exists(select 1 from public.profiles where id=target and (avatar_url is not null or banner_url is not null)) then 'external media cleanup required' end,
 case when exists(select 1 from public.posts child join public.posts parent on parent.id=child.parent_post_id where child.author_id=target and parent.author_id<>target) or exists(select 1 from public.likes l join public.posts p on p.id=l.post_id where l.user_id=target and p.author_id<>target) or exists(select 1 from public.reposts r join public.posts p on p.id=r.post_id where r.user_id=target and p.author_id<>target) then 'shared engagement counter review' end,
 case when exists(select 1 from public."user" where id=target::text) or exists(select 1 from public.account where "userId"=target::text) or exists(select 1 from public.session where "userId"=target::text) then 'legacy identity cleanup required' end
 ],null)::text[]
$$;

create or replace function public.prepare_account_erasure(target uuid) returns text
language plpgsql set search_path=public as $$
declare problems text[];
begin
 perform 1 from public.profiles where id=target for update;
 perform 1 from public.account_deletion_requests where user_id=target for update;
 if exists(select 1 from public.account_erasure_jobs where user_id=target and state='completed') then return 'completed'; end if;
 problems:=public.account_erasure_blockers(target);
 if cardinality(problems)>0 then raise exception 'Erasure blocked: %',array_to_string(problems,', '); end if;
 insert into public.account_erasure_jobs(user_id) values(target) on conflict(user_id) do nothing;
 update public.account_deletion_requests set status='processing',updated_at=now() where user_id=target and status='in_review';
 return 'prepared';
end $$;

-- This is deliberately NOT exposed as an HTTP/server-function action.
-- The offline operator verifies deletion of the corresponding Neon Auth identity,
-- accounts and sessions in neondb before calling this final phase.
create or replace function public.finalize_account_erasure(target uuid) returns text
language plpgsql set search_path=public as $$
declare problems text[];
begin
 if exists(select 1 from public.account_erasure_jobs where user_id=target and state='completed') then return 'completed'; end if;
 perform 1 from public.profiles where id=target for update;
 perform 1 from public.account_deletion_requests where user_id=target for update;
 perform 1 from public.account_erasure_jobs where user_id=target and state='prepared' for update;
 if not found then raise exception 'No prepared erasure job'; end if;
 -- Lock own posts before checking reply dependencies again.
 perform 1 from public.posts where author_id=target order by id for update;
 problems:=public.account_erasure_blockers(target);
 if cardinality(problems)>0 then raise exception 'Erasure blocked: %',array_to_string(problems,', '); end if;
 delete from public.profiles where id=target;
 if not found then raise exception 'Profile missing; reconcile manually'; end if;
 update public.account_erasure_jobs set state='completed',completed_at=now() where user_id=target;
 return 'completed';
end $$;
revoke execute on function public.account_erasure_blockers(uuid) from public;
revoke execute on function public.prepare_account_erasure(uuid) from public;
revoke execute on function public.finalize_account_erasure(uuid) from public;
