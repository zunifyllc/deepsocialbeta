create or replace function public.set_private_profile_preview(viewer uuid,enabled boolean) returns text language plpgsql set search_path=public as $$
begin
 if viewer is null or enabled is null then return 'unavailable';end if;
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

create or replace function public.guard_private_follow_approval() returns trigger language plpgsql set search_path=public as $$
begin
 if not new.require_approval and exists(select 1 from public.profile_content_privacy s where s.user_id=new.user_id and s.followers_only) then raise exception 'Private profiles require follow approval';end if;
 return new;
end $$;

create or replace trigger private_follow_approval_guard before insert or update on public.follow_approval_settings for each row execute function public.guard_private_follow_approval();

create or replace function public.guard_private_post_write() returns trigger language plpgsql set search_path=public as $$
declare private_thread boolean;
begin
 if new.parent_post_id is not null and not public.can_view_published_post(new.parent_post_id,new.author_id) then raise exception 'Post unavailable';end if;
 if coalesce(cardinality(new.media_urls),0)>0 then
 perform id from public.profiles where id=new.author_id for update;
 select exists(select 1 from public.profile_content_privacy where user_id=new.author_id and followers_only) into private_thread;
 if new.parent_post_id is not null then
 private_thread:=private_thread or not public.can_view_published_post(new.parent_post_id,null);
 end if;
 if private_thread then raise exception 'Protected media not available';end if;
 end if;
 return new;
end $$;

create or replace trigger private_post_write_guard before insert or update of media_urls,parent_post_id on public.posts for each row execute function public.guard_private_post_write();

create or replace function public.guard_visible_post_interaction() returns trigger language plpgsql set search_path=public as $$
declare target uuid;
begin
 if tg_table_name='poll_votes' then select post_id into target from public.polls where id=new.poll_id;else target:=new.post_id;end if;
 if not public.can_view_published_post(target,new.user_id) then raise exception 'Post unavailable';end if;
 return new;
end $$;

create or replace trigger private_like_guard before insert on public.likes for each row execute function public.guard_visible_post_interaction();

create or replace trigger private_repost_guard before insert on public.reposts for each row execute function public.guard_visible_post_interaction();

create or replace trigger private_bookmark_guard before insert on public.bookmarks for each row execute function public.guard_visible_post_interaction();

create or replace trigger private_poll_vote_guard before insert or update of option_id on public.poll_votes for each row execute function public.guard_visible_post_interaction();

create or replace function public.remove_my_follower(viewer uuid,follower uuid) returns boolean language plpgsql set search_path=public as $$
declare n integer;
begin
 if viewer is null or follower is null or viewer=follower then return false;end if;
 perform public.lock_follow_pair(viewer,follower);
 delete from public.follows where follower_id=follower and following_id=viewer;
 get diagnostics n=row_count;
 return n>0;
end $$;

revoke execute on function public.set_private_profile_preview(uuid,boolean),public.remove_my_follower(uuid,uuid) from public;
