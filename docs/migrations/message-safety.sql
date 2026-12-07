create table if not exists public.message_privacy(user_id uuid primary key references public.profiles(id) on delete cascade, incoming text not null default 'everyone' check(incoming in ('everyone','friends','nobody')), share_presence boolean not null default false);

create table if not exists public.message_presence(user_id uuid primary key references public.profiles(id) on delete cascade, last_active_at timestamptz not null default now());

revoke all on public.message_privacy,public.message_presence from public;

alter table public.messages add column if not exists deleted_at timestamptz;

create table if not exists public.message_reports(id uuid primary key default gen_random_uuid(), reporter_id uuid references public.profiles(id) on delete set null, message_id uuid references public.messages(id) on delete set null, sender_id uuid references public.profiles(id) on delete set null, reason text not null check(reason in ('spam','harassment','hate','violence','sexual_content','other')), details text not null default '' check(char_length(details)<=500), evidence text not null check(char_length(evidence)<=2000), status text not null default 'pending' check(status in ('pending','reviewed','dismissed')), created_at timestamptz not null default now(), reviewed_at timestamptz, reviewed_by uuid references public.profiles(id) on delete set null, unique(reporter_id,message_id));

revoke all on public.message_reports from public;

create index if not exists message_reports_queue_idx on public.message_reports(status,created_at desc,id desc);

create or replace function public.can_receive_dm(sender uuid, recipient uuid) returns boolean language sql stable set search_path=public as $$
select sender is not null and recipient is not null and sender<>recipient
and exists(select 1 from public.profiles where id=recipient)
and not exists(select 1 from public.blocked_users b where (b.blocked_by=sender and b.blocked_user_id=recipient) or (b.blocked_by=recipient and b.blocked_user_id=sender))
and case coalesce((select incoming from public.message_privacy where user_id=recipient),'everyone')
 when 'everyone' then true when 'friends' then exists(select 1 from public.follows where follower_id=sender and following_id=recipient) and exists(select 1 from public.follows where follower_id=recipient and following_id=sender) else false end
$$;

revoke execute on function public.can_receive_dm(uuid,uuid) from public;

create or replace function public.guard_message_privacy() returns trigger language plpgsql set search_path=public as $$
declare recipient uuid;
begin
 select p into recipient from public.conversations c cross join lateral unnest(c.participants) p where c.id=new.conversation_id and new.sender_id=any(c.participants) and cardinality(c.participants)=2 and p<>new.sender_id limit 1;
 if not public.can_receive_dm(new.sender_id,recipient) then raise exception 'Messaging unavailable for this account';end if;
 return new;
end $$;

create or replace trigger messages_guard_privacy before insert on public.messages for each row execute function public.guard_message_privacy();

create or replace function public.delete_own_dm(target uuid,viewer uuid) returns boolean language plpgsql set search_path=public as $$
declare changed integer;
begin
 update public.messages m set content='Message deleted',deleted_at=now()
 from public.conversations c where m.id=target and m.conversation_id=c.id and viewer=any(c.participants) and m.sender_id=viewer and m.deleted_at is null;
 get diagnostics changed=row_count;
 return changed=1;
end $$;

revoke execute on function public.delete_own_dm(uuid,uuid) from public;

create or replace function public.report_received_dm(target uuid,viewer uuid,why text,notes text) returns boolean language plpgsql set search_path=public as $$
declare changed integer;
begin
 insert into public.message_reports(reporter_id,message_id,sender_id,reason,details,evidence)
 select viewer,m.id,m.sender_id,why,notes,m.content from public.messages m join public.conversations c on c.id=m.conversation_id
 where m.id=target and viewer=any(c.participants) and cardinality(c.participants)=2 and m.sender_id<>viewer and m.deleted_at is null
 on conflict(reporter_id,message_id) do nothing;
 get diagnostics changed=row_count;
 return changed=1;
end $$;

revoke execute on function public.report_received_dm(uuid,uuid,text,text) from public;

create or replace function public.dm_presence_for(target uuid,viewer uuid) returns timestamptz language sql stable set search_path=public as $$
select date_trunc('minute',p.last_active_at) from public.message_presence p join public.message_privacy s on s.user_id=p.user_id
where p.user_id=target and s.share_presence and target<>viewer
and exists(select 1 from public.message_privacy where user_id=viewer and share_presence)
and exists(select 1 from public.follows where follower_id=viewer and following_id=target)
and exists(select 1 from public.follows where follower_id=target and following_id=viewer)
and exists(select 1 from public.conversations c where c.participants @> array[target,viewer] and cardinality(c.participants)=2 and c.request_state='accepted')
and not exists(select 1 from public.blocked_users b where (b.blocked_by=viewer and b.blocked_user_id=target) or (b.blocked_by=target and b.blocked_user_id=viewer))
$$;

revoke execute on function public.dm_presence_for(uuid,uuid) from public;

create or replace function public.unread_navigation_counts(viewer uuid) returns jsonb language sql stable set search_path=public as $$
select jsonb_build_object('messages',(
 select count(*)::int from public.messages m join public.conversations c on c.id=m.conversation_id
 where viewer=any(c.participants) and m.sender_id<>viewer and m.read_at is null and m.deleted_at is null
 and c.request_state in ('accepted','pending')
 and not exists(select 1 from public.blocked_users b where (b.blocked_by=viewer and b.blocked_user_id=any(c.participants)) or (b.blocked_user_id=viewer and b.blocked_by=any(c.participants)))
 ),'notifications',(
 select count(*)::int from public.notifications n left join public.posts p on p.id=n.post_id
 where n.user_id=viewer and n.read_at is null and (n.post_id is null or p.status='published')
 and not exists(select 1 from public.blocked_users b where (b.blocked_by=viewer and b.blocked_user_id in (n.actor_id,p.author_id)) or (b.blocked_user_id=viewer and b.blocked_by in (n.actor_id,p.author_id)))
 and not exists(select 1 from public.muted_users m where m.muted_by=viewer and m.muted_user_id in (n.actor_id,p.author_id))
 ))
$$;
