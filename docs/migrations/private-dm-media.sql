create table if not exists public.private_dm_media(id uuid primary key,owner_id uuid references public.profiles(id) on delete set null,conversation_id uuid references public.conversations(id) on delete set null,message_id uuid unique references public.messages(id) on delete set null,mime text not null check(mime in ('image/jpeg','image/png','image/webp','video/mp4','video/webm')),byte_size integer not null check(byte_size between 1 and 3145728),sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'),state text not null default 'reserved' check(state in ('reserved','ready','removed')),created_at timestamptz not null default now());

revoke all on public.private_dm_media from public;

create index if not exists private_dm_media_owner_idx on public.private_dm_media(owner_id,state);

create table if not exists public.private_dm_media_quota_lock(id integer primary key check(id=1));

insert into public.private_dm_media_quota_lock(id) values(1) on conflict do nothing;

revoke all on public.private_dm_media_quota_lock from public;

create or replace function public.can_access_dm_attachment(target uuid,viewer uuid) returns boolean language sql stable set search_path=public as $$
select exists(select 1 from public.private_dm_media a join public.messages m on m.id=a.message_id join public.conversations c on c.id=m.conversation_id and c.id=a.conversation_id
where a.id=target and a.state='ready' and a.owner_id=m.sender_id and m.deleted_at is null and viewer=any(c.participants) and cardinality(c.participants)=2 and c.request_state='accepted'
and not exists(select 1 from public.blocked_users b where (b.blocked_by=viewer and b.blocked_user_id=any(c.participants)) or (b.blocked_user_id=viewer and b.blocked_by=any(c.participants))))
$$;

create or replace function public.can_send_dm_attachment(target uuid,viewer uuid) returns boolean language sql stable set search_path=public as $$
select exists(select 1 from public.conversations c where c.id=target and viewer=any(c.participants) and cardinality(c.participants)=2 and c.request_state='accepted' and public.can_receive_dm(viewer,(select p from unnest(c.participants) p where p<>viewer limit 1)) and not exists(select 1 from public.social_suspensions s where s.user_id=viewer and s.active))
$$;

create or replace function public.reserve_dm_attachment(asset uuid,target uuid,viewer uuid,media_type text,size_bytes integer,digest text) returns text language plpgsql set search_path=public as $$
declare existing public.private_dm_media%rowtype;
begin
 if not public.can_send_dm_attachment(target,viewer) then raise exception 'Attachment unavailable';end if;
 perform id from public.private_dm_media_quota_lock where id=1 for update;
 select * into existing from public.private_dm_media where id=asset;
 if found then
 if existing.owner_id=viewer and existing.conversation_id=target and existing.mime=media_type and existing.byte_size=size_bytes and existing.sha256=digest and existing.state='ready' and public.can_access_dm_attachment(asset,viewer) then return 'ready';end if;
 raise exception 'Attachment already exists';
 end if;
 if size_bytes not between 1 and 3145728 then raise exception 'Attachment too large';end if;
 if (select coalesce(sum(byte_size),0) from public.private_dm_media where state<>'removed')+size_bytes>1073741824 then raise exception 'Storage limit reached';end if;
 if (select coalesce(sum(byte_size),0) from public.private_dm_media where owner_id=viewer and state<>'removed')+size_bytes>52428800 then raise exception 'User storage limit reached';end if;
 insert into public.private_dm_media(id,owner_id,conversation_id,mime,byte_size,sha256) values(asset,viewer,target,media_type,size_bytes,digest);
 return 'reserved';
end $$;

create or replace function public.finalize_dm_attachment(asset uuid,viewer uuid) returns uuid language plpgsql set search_path=public as $$
declare a public.private_dm_media%rowtype;mid uuid;
begin
 select * into a from public.private_dm_media where id=asset and owner_id=viewer for update;
 if not found or a.state<>'reserved' or not public.can_send_dm_attachment(a.conversation_id,viewer) then raise exception 'Attachment unavailable';end if;
 insert into public.messages(conversation_id,sender_id,content) values(a.conversation_id,viewer,case when a.mime like 'image/%' then 'Photo attachment' else 'Video attachment' end) returning id into mid;
 update public.private_dm_media set state='ready',message_id=mid where id=asset;
 return mid;
end $$;

revoke execute on function public.can_access_dm_attachment(uuid,uuid),public.can_send_dm_attachment(uuid,uuid),public.reserve_dm_attachment(uuid,uuid,uuid,text,integer,text),public.finalize_dm_attachment(uuid,uuid) from public;
