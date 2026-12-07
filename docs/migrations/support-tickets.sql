create table if not exists public.support_tickets(id uuid primary key default gen_random_uuid(),owner_id uuid not null references public.profiles(id) on delete cascade,subject text not null check(char_length(btrim(subject)) between 3 and 120),category text not null check(category in ('account','technical','privacy','other')),status text not null default 'open' check(status in ('open','answered','closed')),created_at timestamptz not null default now(),updated_at timestamptz not null default now());

create table if not exists public.support_ticket_messages(id uuid primary key default gen_random_uuid(),ticket_id uuid not null references public.support_tickets(id) on delete cascade,sender_id uuid references public.profiles(id) on delete set null,sender_role text not null check(sender_role in ('customer','support')),body text not null check(char_length(btrim(body)) between 1 and 2000),created_at timestamptz not null default now());

create table if not exists public.support_ticket_events(id uuid primary key default gen_random_uuid(),ticket_id uuid not null references public.support_tickets(id) on delete cascade,actor_id uuid references public.profiles(id) on delete set null,actor_role text not null check(actor_role in ('customer','support')),action text not null check(action in ('created','replied','closed')),created_at timestamptz not null default now());

create index if not exists support_tickets_owner_idx on public.support_tickets(owner_id,updated_at desc,id desc);

create index if not exists support_tickets_status_idx on public.support_tickets(status,updated_at desc,id desc);

create index if not exists support_messages_history_idx on public.support_ticket_messages(ticket_id,created_at desc,id desc);

create index if not exists support_messages_sender_idx on public.support_ticket_messages(sender_id,created_at desc);

revoke all on public.support_tickets,public.support_ticket_messages,public.support_ticket_events from public;

create or replace function public.create_support_ticket(viewer uuid,title text,topic text,content text) returns uuid language plpgsql set search_path=public as $$
declare ticket uuid;
begin
 if viewer is null then raise exception 'Forbidden' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('support:'||viewer::text,0));
 if not exists(select 1 from public.profiles where id=viewer) then raise exception 'Forbidden' using errcode='42501';end if;
 if (select count(*) from public.support_tickets where owner_id=viewer and created_at>now()-interval '24 hours')>=5 then raise exception 'Daily ticket limit';end if;
 if (select count(*) from public.support_tickets where owner_id=viewer and status<>'closed')>=10 then raise exception 'Open ticket limit';end if;
 insert into public.support_tickets(owner_id,subject,category) values(viewer,title,topic) returning id into ticket;
 insert into public.support_ticket_messages(ticket_id,sender_id,sender_role,body) values(ticket,viewer,'customer',content);
 insert into public.support_ticket_events(ticket_id,actor_id,actor_role,action) values(ticket,viewer,'customer','created');
 return ticket;
end $$;

create or replace function public.reply_support_ticket(viewer uuid,target uuid,content text,as_admin boolean) returns uuid language plpgsql set search_path=public as $$
declare t public.support_tickets%rowtype;mid uuid;role_name text;
begin
 if viewer is null or as_admin is null then raise exception 'Forbidden' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('support:'||viewer::text,0));
 select * into t from public.support_tickets where id=target for update;
 if not found or (as_admin and not exists(select 1 from public.user_roles where user_id=viewer and role='admin')) or (not as_admin and t.owner_id<>viewer) then raise exception 'Ticket unavailable' using errcode='42501';end if;
 if t.status='closed' then raise exception 'Ticket closed';end if;
 if not as_admin and (select count(*) from public.support_ticket_messages where sender_id=viewer and created_at>now()-interval '24 hours')>=30 then raise exception 'Daily reply limit';end if;
 if (select count(*) from public.support_ticket_messages where ticket_id=target)>=200 then raise exception 'Ticket message limit';end if;
 role_name:=case when as_admin then 'support' else 'customer' end;
 insert into public.support_ticket_messages(ticket_id,sender_id,sender_role,body) values(target,viewer,role_name,content) returning id into mid;
 update public.support_tickets set status=case when as_admin then 'answered' else 'open' end,updated_at=now() where id=target;
 insert into public.support_ticket_events(ticket_id,actor_id,actor_role,action) values(target,viewer,role_name,'replied');
 return mid;
end $$;

create or replace function public.close_support_ticket(viewer uuid,target uuid,as_admin boolean) returns boolean language plpgsql set search_path=public as $$
declare t public.support_tickets%rowtype;
begin
 if viewer is null or as_admin is null then raise exception 'Forbidden' using errcode='42501';end if;
 select * into t from public.support_tickets where id=target for update;
 if not found or (as_admin and not exists(select 1 from public.user_roles where user_id=viewer and role='admin')) or (not as_admin and t.owner_id<>viewer) then raise exception 'Ticket unavailable' using errcode='42501';end if;
 if t.status='closed' then return false;end if;
 update public.support_tickets set status='closed',updated_at=now() where id=target;
 insert into public.support_ticket_events(ticket_id,actor_id,actor_role,action) values(target,viewer,case when as_admin then 'support' else 'customer' end,'closed');
 return true;
end $$;

revoke execute on function public.create_support_ticket(uuid,text,text,text),public.reply_support_ticket(uuid,uuid,text,boolean),public.close_support_ticket(uuid,uuid,boolean) from public;
