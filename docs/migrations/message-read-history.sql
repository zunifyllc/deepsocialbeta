alter table public.messages add column if not exists read_at timestamptz;

create index if not exists messages_history_cursor_idx on public.messages(conversation_id,created_at desc,id desc);

create index if not exists messages_unread_idx on public.messages(conversation_id,sender_id) where read_at is null;

create index if not exists notifications_unread_idx on public.notifications(user_id) where read_at is null;

create or replace function public.mark_message_batch_read(target uuid, viewer uuid, ids uuid[]) returns integer language plpgsql set search_path=public as $$
declare changed integer;
begin
 if viewer is null or coalesce(cardinality(ids),0) not between 1 and 100 then return 0; end if;
 update public.messages m set read_at=now()
 from public.conversations c
 where c.id=target and m.conversation_id=c.id and m.id=any(ids)
 and viewer=any(c.participants) and cardinality(c.participants)=2
 and m.sender_id<>viewer and m.read_at is null and c.request_state in ('accepted','pending')
 and not exists(select 1 from public.blocked_users b where (b.blocked_by=viewer and b.blocked_user_id=any(c.participants)) or (b.blocked_user_id=viewer and b.blocked_by=any(c.participants)));
 get diagnostics changed=row_count;
 return changed;
end $$;

revoke execute on function public.mark_message_batch_read(uuid,uuid,uuid[]) from public;

create or replace function public.unread_navigation_counts(viewer uuid) returns jsonb language sql stable set search_path=public as $$
select jsonb_build_object('messages',(
 select count(*)::int from public.messages m join public.conversations c on c.id=m.conversation_id
 where viewer=any(c.participants) and m.sender_id<>viewer and m.read_at is null
 and c.request_state in ('accepted','pending')
 and not exists(select 1 from public.blocked_users b where (b.blocked_by=viewer and b.blocked_user_id=any(c.participants)) or (b.blocked_user_id=viewer and b.blocked_by=any(c.participants)))
 ),'notifications',(
 select count(*)::int from public.notifications n left join public.posts p on p.id=n.post_id
 where n.user_id=viewer and n.read_at is null and (n.post_id is null or p.status='published')
 and not exists(select 1 from public.blocked_users b where (b.blocked_by=viewer and b.blocked_user_id in (n.actor_id,p.author_id)) or (b.blocked_user_id=viewer and b.blocked_by in (n.actor_id,p.author_id)))
 and not exists(select 1 from public.muted_users m where m.muted_by=viewer and m.muted_user_id in (n.actor_id,p.author_id))
 ))
$$;

revoke execute on function public.unread_navigation_counts(uuid) from public;
