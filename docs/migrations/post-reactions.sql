create table if not exists public.post_reactions(post_id uuid not null references public.posts(id) on delete cascade,user_id uuid not null references public.profiles(id) on delete cascade,reaction text not null check(reaction in ('love','laugh','wow','sad','angry','celebrate')),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),primary key(post_id,user_id));

create index if not exists post_reactions_counts_idx on public.post_reactions(post_id,reaction);

create index if not exists post_reactions_user_idx on public.post_reactions(user_id);

revoke all on public.post_reactions from public;

create or replace function public.can_react_to_post(target uuid,viewer uuid) returns boolean language sql stable set search_path=public as $$
with recursive chain as (
 select id,parent_post_id,author_id,status,array[id] as path,1 as depth from public.posts where id=target
 union all select p.id,p.parent_post_id,p.author_id,p.status,c.path||p.id,c.depth+1 from chain c join public.posts p on p.id=c.parent_post_id where c.depth<64 and not(p.id=any(c.path))
)
select viewer is not null and coalesce(bool_or(parent_post_id is null),false) and coalesce(bool_and(status='published' and not exists(select 1 from public.blocked_users b where (b.blocked_by=viewer and b.blocked_user_id=chain.author_id) or (b.blocked_user_id=viewer and b.blocked_by=chain.author_id))),false) from chain
$$;

create or replace function public.read_post_reaction(target uuid,viewer uuid) returns jsonb language sql stable set search_path=public as $$
select case when public.can_react_to_post(target,viewer) then jsonb_build_object('selected',(select reaction from public.post_reactions where post_id=target and user_id=viewer),'counts',coalesce((select jsonb_object_agg(reaction,n) from (select reaction,count(*)::int as n from public.post_reactions where post_id=target group by reaction) counts),'{}'::jsonb)) else null end
$$;

create or replace function public.set_post_reaction(target uuid,viewer uuid,choice text) returns jsonb language plpgsql set search_path=public as $$
begin
 perform id from public.posts where id=target for update;
 if not found or not public.can_react_to_post(target,viewer) or not exists(select 1 from public.profiles where id=viewer) or exists(select 1 from public.social_suspensions where user_id=viewer and active) then raise exception 'Reaction unavailable' using errcode='42501';end if;
 if choice is null then delete from public.post_reactions where post_id=target and user_id=viewer;
 else insert into public.post_reactions(post_id,user_id,reaction) values(target,viewer,choice) on conflict(post_id,user_id) do update set reaction=excluded.reaction,updated_at=now() where post_reactions.reaction<>excluded.reaction;end if;
 return public.read_post_reaction(target,viewer);
end $$;

revoke execute on function public.can_react_to_post(uuid,uuid),public.read_post_reaction(uuid,uuid),public.set_post_reaction(uuid,uuid,text) from public;
