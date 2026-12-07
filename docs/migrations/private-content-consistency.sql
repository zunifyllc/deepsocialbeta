create or replace function public.lock_private_content_change() returns trigger language plpgsql set search_path=public as $$
begin
 perform pg_advisory_xact_lock(711247,1);
 return null;
end $$;

create or replace trigger private_content_post_statement_lock before insert or update of author_id,media_urls,parent_post_id on public.posts for each statement execute function public.lock_private_content_change();

create or replace function public.set_private_profile_preview(viewer uuid,enabled boolean) returns text language plpgsql set search_path=public as $$
begin
 if viewer is null or enabled is null then return 'unavailable';end if;
 perform pg_advisory_xact_lock(711247,1);
 perform id from public.profiles where id=viewer for update;
 if not found then return 'unavailable';end if;
 if enabled and exists(
 with recursive descendants as (
 select id,media_urls,array[id] as path from public.posts where author_id=viewer
 union all select p.id,p.media_urls,d.path||p.id from descendants d join public.posts p on p.parent_post_id=d.id where not(p.id=any(d.path))
 ) select 1 from descendants where coalesce(cardinality(media_urls),0)>0
 ) then return 'public_media_exists';end if;
 if enabled then perform public.set_follow_approval(viewer,true);end if;
 insert into public.profile_content_privacy(user_id,followers_only) values(viewer,enabled) on conflict(user_id) do update set followers_only=excluded.followers_only;
 return 'saved';
end $$;

create or replace function public.unread_navigation_counts(viewer uuid) returns jsonb language sql stable set search_path=public as $$
select jsonb_build_object('messages',(
 select count(*)::int from public.messages m join public.conversations c on c.id=m.conversation_id
 where viewer=any(c.participants) and m.sender_id<>viewer and m.read_at is null and m.deleted_at is null
 and c.request_state in ('accepted','pending')
 and not exists(select 1 from public.blocked_users b where (b.blocked_by=viewer and b.blocked_user_id=any(c.participants)) or (b.blocked_user_id=viewer and b.blocked_by=any(c.participants)))
 ),'notifications',(
 select count(*)::int from public.notifications n left join public.posts p on p.id=n.post_id
 where n.user_id=viewer and n.read_at is null and (n.post_id is null or public.can_view_published_post(p.id,viewer))
 and not exists(select 1 from public.blocked_users b where (b.blocked_by=viewer and b.blocked_user_id in (n.actor_id,p.author_id)) or (b.blocked_user_id=viewer and b.blocked_by in (n.actor_id,p.author_id)))
 and not exists(select 1 from public.muted_users m where m.muted_by=viewer and m.muted_user_id in (n.actor_id,p.author_id))
 ))
$$;
;

revoke execute on function public.lock_private_content_change() from public;
