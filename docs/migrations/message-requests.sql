alter table public.conversations add column if not exists request_state text not null default 'accepted', add column if not exists requested_by uuid;

alter table public.conversations alter column request_state set default 'draft';

update public.conversations c set request_state='draft' where c.request_state='accepted' and c.requested_by is null and not exists(select 1 from public.messages m where m.conversation_id=c.id);

alter table public.conversations add constraint conversations_request_state_check check(request_state in ('draft','pending','accepted','declined') and (requested_by is null or requested_by=any(participants)) and (request_state not in ('pending','declined') or requested_by is not null));

create or replace function public.guard_message_request() returns trigger language plpgsql set search_path=public as $$
declare c public.conversations%rowtype; recipient uuid; mutual boolean;
begin
 select * into c from public.conversations where id=new.conversation_id for update;
 if not found or cardinality(c.participants)<>2 or not(new.sender_id=any(c.participants)) then raise exception 'Conversation not found';end if;
 select p into recipient from unnest(c.participants) p where p<>new.sender_id limit 1;
 if recipient is null or not exists(select 1 from public.profiles where id=recipient) then raise exception 'Conversation not found';end if;
 if exists(select 1 from public.blocked_users b where (b.blocked_by=new.sender_id and b.blocked_user_id=recipient) or (b.blocked_by=recipient and b.blocked_user_id=new.sender_id)) then raise exception 'Account blocked';end if;
 if c.request_state in ('pending','declined') then raise exception 'Message request is not accepted';end if;
 if c.request_state='draft' then
 select exists(select 1 from public.follows where follower_id=new.sender_id and following_id=recipient) and exists(select 1 from public.follows where follower_id=recipient and following_id=new.sender_id) into mutual;
 update public.conversations set request_state=case when mutual then 'accepted' else 'pending' end,requested_by=new.sender_id where id=c.id;
 end if;
 return new;
end $$;

create or replace trigger messages_guard_request before insert on public.messages for each row execute function public.guard_message_request();

create or replace function public.respond_message_request(target uuid, viewer uuid, accept boolean) returns text language plpgsql set search_path=public as $$
declare c public.conversations%rowtype;
begin
 select * into c from public.conversations where id=target for update;
 if not found or viewer is null or not(viewer=any(c.participants)) or c.request_state<>'pending' or c.requested_by=viewer then raise exception 'Request unavailable';end if;
 if exists(select 1 from public.blocked_users b where (b.blocked_by=viewer and b.blocked_user_id=c.requested_by) or (b.blocked_by=c.requested_by and b.blocked_user_id=viewer)) then raise exception 'Account blocked';end if;
 update public.conversations set request_state=case when accept then 'accepted' else 'declined' end,updated_at=now() where id=target returning request_state into c.request_state;
 return c.request_state;
end $$;

revoke execute on function public.respond_message_request(uuid,uuid,boolean) from public;

create index if not exists conversations_request_state_updated_idx on public.conversations(request_state,updated_at desc);
