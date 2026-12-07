create table if not exists public.follow_approval_settings(user_id uuid primary key references public.profiles(id) on delete cascade, require_approval boolean not null default false);

create table if not exists public.follow_requests(requester_id uuid references public.profiles(id) on delete cascade, target_id uuid references public.profiles(id) on delete cascade, status text not null default 'pending' check(status in ('pending','approved')), created_at timestamptz not null default now(), primary key(requester_id,target_id),check(requester_id<>target_id));

revoke all on public.follow_approval_settings,public.follow_requests from public;

create index if not exists follow_requests_target_idx on public.follow_requests(target_id,created_at desc,requester_id desc) where status='pending';

create or replace function public.lock_follow_pair(a uuid,b uuid) returns void language plpgsql set search_path=public as $$
begin
 perform id from public.profiles where id in (a,b) order by id for update;
end $$;

create or replace function public.guard_approved_follow() returns trigger language plpgsql set search_path=public as $$
begin
 perform public.lock_follow_pair(new.follower_id,new.following_id);
 if new.follower_id=new.following_id or exists(select 1 from public.blocked_users b where (b.blocked_by=new.follower_id and b.blocked_user_id=new.following_id) or (b.blocked_by=new.following_id and b.blocked_user_id=new.follower_id)) then raise exception 'Follow unavailable';end if;
 if exists(select 1 from public.follow_approval_settings s where s.user_id=new.following_id and s.require_approval) and not exists(select 1 from public.follow_requests r where r.requester_id=new.follower_id and r.target_id=new.following_id and r.status='approved') then raise exception 'Follow approval required';end if;
 return new;
end $$;

create or replace trigger follows_require_approval before insert on public.follows for each row execute function public.guard_approved_follow();

create or replace function public.clear_follow_requests_on_block() returns trigger language plpgsql set search_path=public as $$
begin
 perform public.lock_follow_pair(new.blocked_by,new.blocked_user_id);
 delete from public.follow_requests where (requester_id=new.blocked_by and target_id=new.blocked_user_id) or (requester_id=new.blocked_user_id and target_id=new.blocked_by);
 return new;
end $$;

create or replace trigger blocked_users_clear_follow_requests before insert on public.blocked_users for each row execute function public.clear_follow_requests_on_block();

create or replace function public.toggle_approved_follow(viewer uuid,target uuid) returns jsonb language plpgsql set search_path=public as $$
declare removed integer;
begin
 if viewer is null or target is null or viewer=target then raise exception 'Follow unavailable';end if;
 perform public.lock_follow_pair(viewer,target);
 if not exists(select 1 from public.profiles where id=viewer) or not exists(select 1 from public.profiles where id=target) or exists(select 1 from public.blocked_users b where (b.blocked_by=viewer and b.blocked_user_id=target) or (b.blocked_by=target and b.blocked_user_id=viewer)) then raise exception 'Follow unavailable';end if;
 delete from public.follows where follower_id=viewer and following_id=target;
 get diagnostics removed=row_count;
 if removed>0 then return jsonb_build_object('following',false,'requested',false);end if;
 delete from public.follow_requests where requester_id=viewer and target_id=target;
 get diagnostics removed=row_count;
 if removed>0 then return jsonb_build_object('following',false,'requested',false);end if;
 if exists(select 1 from public.follow_approval_settings where user_id=target and require_approval) then
 insert into public.follow_requests(requester_id,target_id) values(viewer,target);
 return jsonb_build_object('following',false,'requested',true);
 end if;
 insert into public.follows(follower_id,following_id) values(viewer,target);
 insert into public.notifications(user_id,actor_id,type) values(target,viewer,'follow');
 return jsonb_build_object('following',true,'requested',false);
end $$;

create or replace function public.respond_follow_request(viewer uuid,requester uuid,accept boolean) returns boolean language plpgsql set search_path=public as $$
declare changed integer;
begin
 if viewer is null or requester is null or viewer=requester then raise exception 'Request unavailable';end if;
 perform public.lock_follow_pair(viewer,requester);
 if exists(select 1 from public.blocked_users b where (b.blocked_by=viewer and b.blocked_user_id=requester) or (b.blocked_by=requester and b.blocked_user_id=viewer)) then raise exception 'Request unavailable';end if;
 update public.follow_requests set status='approved' where requester_id=requester and target_id=viewer and status='pending';
 get diagnostics changed=row_count;
 if changed<>1 then return false;end if;
 if accept then
 insert into public.follows(follower_id,following_id) values(requester,viewer) on conflict(follower_id,following_id) do nothing;
 insert into public.notifications(user_id,actor_id,type) values(viewer,requester,'follow');
 end if;
 delete from public.follow_requests where requester_id=requester and target_id=viewer;
 return true;
end $$;

create or replace function public.set_follow_approval(viewer uuid,enabled boolean) returns boolean language plpgsql set search_path=public as $$
begin
 if viewer is null or enabled is null then raise exception 'Invalid settings';end if;
 perform id from public.profiles where id=viewer for update;
 if not found then raise exception 'Profile unavailable';end if;
 insert into public.follow_approval_settings(user_id,require_approval) values(viewer,enabled) on conflict(user_id) do update set require_approval=excluded.require_approval;
 return enabled;
end $$;

revoke execute on function public.lock_follow_pair(uuid,uuid),public.toggle_approved_follow(uuid,uuid),public.respond_follow_request(uuid,uuid,boolean),public.set_follow_approval(uuid,boolean) from public;
