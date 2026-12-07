create table if not exists public.platform_settings(id integer primary key check(id=1), display_name text not null default 'DeepSocial' check(char_length(display_name) between 1 and 40), announcement text not null default '' check(char_length(announcement)<=280), ads_enabled boolean not null default true, small_enabled boolean not null default true, rectangle_enabled boolean not null default true, small_interval integer not null default 5 check(small_interval between 5 and 100), rectangle_interval integer not null default 10 check(rectangle_interval between 10 and 100), maintenance_until timestamptz, maintenance_message text not null default 'Scheduled maintenance. Please try again shortly.' check(char_length(maintenance_message) between 1 and 280), revision integer not null default 0, updated_at timestamptz not null default now());

insert into public.platform_settings(id) values(1) on conflict do nothing;

create table if not exists public.platform_settings_audit(id uuid primary key default gen_random_uuid(),actor_id uuid references public.profiles(id) on delete set null,actor_username text not null,action text not null check(action in ('settings_updated','maintenance_started','maintenance_ended')),previous_values jsonb not null,new_values jsonb not null,created_at timestamptz not null default now());

create index if not exists platform_settings_audit_created_idx on public.platform_settings_audit(created_at desc,id desc);

revoke all on public.platform_settings,public.platform_settings_audit from public;

create or replace function public.update_platform_settings(viewer uuid,expected_revision integer,settings jsonb) returns jsonb language plpgsql set search_path=public as $$
declare old_row public.platform_settings%rowtype;new_row public.platform_settings%rowtype;
begin
 if not exists(select 1 from public.user_roles where user_id=viewer and role='admin') then raise exception 'Forbidden' using errcode='42501';end if;
 select * into old_row from public.platform_settings where id=1 for update;
 if old_row.revision<>expected_revision then raise exception 'Settings changed; reload' using errcode='40001';end if;
 update public.platform_settings set display_name=settings->>'display_name',announcement=settings->>'announcement',ads_enabled=(settings->>'ads_enabled')::boolean,small_enabled=(settings->>'small_enabled')::boolean,rectangle_enabled=(settings->>'rectangle_enabled')::boolean,small_interval=(settings->>'small_interval')::integer,rectangle_interval=(settings->>'rectangle_interval')::integer,maintenance_message=settings->>'maintenance_message',revision=revision+1,updated_at=now() where id=1 returning * into new_row;
 insert into public.platform_settings_audit(actor_id,actor_username,action,previous_values,new_values) select viewer,username,'settings_updated',to_jsonb(old_row)-'id',to_jsonb(new_row)-'id' from public.profiles where id=viewer;
 return to_jsonb(new_row)-'id';
end $$;

create or replace function public.change_platform_maintenance(viewer uuid,expected_revision integer,duration_minutes integer) returns jsonb language plpgsql set search_path=public as $$
declare old_row public.platform_settings%rowtype;new_row public.platform_settings%rowtype;
begin
 if not exists(select 1 from public.user_roles where user_id=viewer and role='admin') then raise exception 'Forbidden' using errcode='42501';end if;
 if duration_minutes is null or duration_minutes<0 or duration_minutes>120 or (duration_minutes>0 and duration_minutes<5) then raise exception 'Invalid duration';end if;
 select * into old_row from public.platform_settings where id=1 for update;
 if old_row.revision<>expected_revision then raise exception 'Settings changed; reload' using errcode='40001';end if;
 update public.platform_settings set maintenance_until=case when duration_minutes=0 then null else now()+make_interval(mins=>duration_minutes) end,revision=revision+1,updated_at=now() where id=1 returning * into new_row;
 insert into public.platform_settings_audit(actor_id,actor_username,action,previous_values,new_values) select viewer,username,case when duration_minutes=0 then 'maintenance_ended' else 'maintenance_started' end,to_jsonb(old_row)-'id',to_jsonb(new_row)-'id' from public.profiles where id=viewer;
 return to_jsonb(new_row)-'id';
end $$;

revoke execute on function public.update_platform_settings(uuid,integer,jsonb),public.change_platform_maintenance(uuid,integer,integer) from public;
