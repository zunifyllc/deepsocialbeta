-- Additive launch trust changes; widen the existing notification check without deleting rows.
alter table public.notifications drop constraint notifications_type_check, add constraint notifications_type_check check(type in ('like','reply','follow','mention','repost','poll_vote'));
create table if not exists public.account_deletion_requests (
 user_id uuid primary key references public.profiles(id) on delete cascade,
 status text not null default 'pending' check(status in ('pending','in_review','cancelled')),
 requested_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 reviewed_by uuid references public.profiles(id) on delete set null
);
create or replace function public.notify_published_mentions() returns trigger language plpgsql set search_path=public as $$
begin
 if new.status <> 'published' then return new; end if;
 if tg_op='UPDATE' then if old.status='published' then return new; end if; end if;
 insert into public.notifications(user_id,actor_id,type,post_id)
 select p.id,new.author_id,'mention',new.id
 from public.profiles p
 join (select distinct lower(t.tag[1]) as username from regexp_matches(new.content,'(?<![A-Za-z0-9_@#])@([A-Za-z0-9_]{3,15})(?![A-Za-z0-9_])','g') t(tag) order by username limit 10) handles on lower(p.username)=handles.username
 where p.id<>new.author_id
 and not exists (select 1 from public.blocked_users b where (b.blocked_by=p.id and b.blocked_user_id=new.author_id) or (b.blocked_by=new.author_id and b.blocked_user_id=p.id))
 and not exists (select 1 from public.muted_users m where m.muted_by=p.id and m.muted_user_id=new.author_id)
 and not exists (select 1 from public.notifications n where n.user_id=p.id and n.actor_id=new.author_id and n.post_id=new.id and n.type='mention');
 return new;
end $$;
create or replace trigger posts_notify_published_mentions after insert or update of status on public.posts for each row execute function public.notify_published_mentions();
