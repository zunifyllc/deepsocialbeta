create table if not exists public.profile_content_privacy(user_id uuid primary key references public.profiles(id) on delete cascade,followers_only boolean not null default false);

revoke all on public.profile_content_privacy from public;

create or replace function public.can_view_author_content(author uuid,viewer uuid) returns boolean language sql stable set search_path=public as $$
select author is not null and exists(select 1 from public.profiles p where p.id=author)
and (coalesce(author=viewer,false) or not exists(select 1 from public.blocked_users b where (b.blocked_by=viewer and b.blocked_user_id=author) or (b.blocked_by=author and b.blocked_user_id=viewer)))
and (coalesce(author=viewer,false) or not exists(select 1 from public.profile_content_privacy p where p.user_id=author and p.followers_only) or exists(select 1 from public.follows f where f.follower_id=viewer and f.following_id=author))
$$;

create or replace function public.can_view_published_post(target uuid,viewer uuid) returns boolean language sql stable set search_path=public as $$
with recursive chain as (
 select p.id,p.parent_post_id,p.author_id,p.status,array[p.id] as path,1 as depth from public.posts p where p.id=target
 union all
 select p.id,p.parent_post_id,p.author_id,p.status,c.path||p.id,c.depth+1 from chain c join public.posts p on p.id=c.parent_post_id
 where c.depth<64 and not(p.id=any(c.path))
)
select coalesce(bool_and(coalesce(status='published' and public.can_view_author_content(author_id,viewer),false)),false)
 and coalesce(bool_or(parent_post_id is null),false) from chain
$$;

revoke execute on function public.can_view_author_content(uuid,uuid),public.can_view_published_post(uuid,uuid) from public;
