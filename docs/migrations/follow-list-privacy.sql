create table if not exists public.follow_list_privacy (
 user_id uuid primary key references public.profiles(id) on delete cascade,
 hide_followers boolean not null default false,
 hide_following boolean not null default false,
 updated_at timestamptz not null default now()
);
revoke all on public.follow_list_privacy from public;

-- One snapshot checks permission and reads the page. Only the app's
-- authenticated server function may supply the viewer ID; never browser input.
create or replace function public.read_follow_list(target uuid, viewer uuid, direction text, page_number integer)
returns jsonb language sql stable set search_path=public as $$
 with access_check as (
 select case when viewer is null or direction not in ('followers','following') or page_number not between 0 and 10000 then 'unavailable'
 when not exists(select 1 from public.profiles where id=target) then 'unavailable'
 when viewer=target then 'visible'
 when exists(select 1 from public.blocked_users b where (b.blocked_by=target and b.blocked_user_id=viewer) or (b.blocked_by=viewer and b.blocked_user_id=target)) then 'unavailable'
 when exists(select 1 from public.follow_list_privacy s where s.user_id=target and (case when direction='followers' then s.hide_followers else s.hide_following end)) then 'hidden'
 else 'visible' end as visibility
 ), members as (
 select f.follower_id as member_id, f.created_at, f.id as edge_id from public.follows f where direction='followers' and f.following_id=target
 union all
 select f.following_id as member_id, f.created_at, f.id as edge_id from public.follows f where direction='following' and f.follower_id=target
 ), page_rows as (
 select p.id,p.username,p.display_name,p.avatar_url,p.bio,p.is_verified,m.created_at,m.edge_id,
 exists(select 1 from public.follows f where f.follower_id=viewer and f.following_id=p.id) as following
 from members m join public.profiles p on p.id=m.member_id
 where (select visibility from access_check)='visible'
 and not exists(select 1 from public.blocked_users b where (b.blocked_by=p.id and b.blocked_user_id=viewer) or (b.blocked_by=viewer and b.blocked_user_id=p.id))
 and not exists(select 1 from public.muted_users mu where mu.muted_by=viewer and mu.muted_user_id=p.id)
 order by m.created_at desc,m.edge_id desc limit 21 offset (greatest(0,least(coalesce(page_number,0),10000))*20)
 )
 select jsonb_build_object('visibility',visibility,'users',coalesce((select jsonb_agg(to_jsonb(r)-'created_at'-'edge_id' order by r.created_at desc,r.edge_id desc) from page_rows r),'[]'::jsonb)) from access_check
$$;
revoke execute on function public.read_follow_list(uuid,uuid,text,integer) from public;
create index if not exists follows_incoming_page_idx on public.follows(following_id,created_at desc,id desc);
create index if not exists follows_outgoing_page_idx on public.follows(follower_id,created_at desc,id desc);
