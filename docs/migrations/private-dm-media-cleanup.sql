alter table public.private_dm_media add column if not exists cleanup_claim uuid, add column if not exists cleanup_claimed_at timestamptz, add column if not exists report_hold boolean not null default false, add column if not exists removed_at timestamptz;

alter table public.message_reports add column if not exists reported_media_id uuid references public.private_dm_media(id) on delete set null;

create index if not exists private_dm_media_cleanup_idx on public.private_dm_media(state,created_at) where state<>'removed' and not report_hold;

create or replace function public.finalize_dm_attachment(asset uuid,viewer uuid) returns uuid language plpgsql set search_path=public as $$
declare a public.private_dm_media%rowtype;mid uuid;
begin
 select * into a from public.private_dm_media where id=asset and owner_id=viewer for update;
 if not found or a.state<>'reserved' or a.cleanup_claim is not null or a.created_at<now()-interval '1 hour' or not public.can_send_dm_attachment(a.conversation_id,viewer) then raise exception 'Attachment unavailable';end if;
 insert into public.messages(conversation_id,sender_id,content) values(a.conversation_id,viewer,case when a.mime like 'image/%' then 'Photo attachment' else 'Video attachment' end) returning id into mid;
 update public.private_dm_media set state='ready',message_id=mid where id=asset;
 return mid;
end $$;

create or replace function public.report_received_dm(target uuid,viewer uuid,why text,notes text) returns boolean language plpgsql set search_path=public as $$
declare msg public.messages%rowtype; media uuid; changed integer;
begin
 select m.* into msg from public.messages m join public.conversations c on c.id=m.conversation_id where m.id=target and viewer=any(c.participants) and cardinality(c.participants)=2 and m.sender_id<>viewer and m.deleted_at is null for update of m;
 if not found then return false;end if;
 select a.id into media from public.private_dm_media a where a.message_id=msg.id and a.state='ready' and a.cleanup_claim is null for update;
 insert into public.message_reports(reporter_id,message_id,sender_id,reason,details,evidence,reported_media_id)
 values(viewer,msg.id,msg.sender_id,why,notes,msg.content,media)
 on conflict(reporter_id,message_id) do nothing;
 get diagnostics changed=row_count;
 if changed=1 and media is not null then update public.private_dm_media set report_hold=true where id=media;end if;
 return changed=1;
end $$;

create or replace function public.claim_dm_media_cleanup(batch_limit integer,claim_id uuid) returns table(asset_id uuid) language sql volatile set search_path=public as $$
with candidates as (
 select a.id from public.private_dm_media a
 left join public.messages m on m.id=a.message_id
 where a.state<>'removed' and not a.report_hold
 and (a.cleanup_claimed_at is null or a.cleanup_claimed_at<now()-interval '15 minutes')
 and ((a.state='reserved' and a.created_at<now()-interval '1 hour')
 or (a.state='ready' and (m.deleted_at<now()-interval '24 hours' or (a.message_id is null and a.created_at<now()-interval '24 hours'))))
 order by a.created_at,a.id limit greatest(0,least(coalesce(batch_limit,0),10)) for update of a skip locked
), claimed as (
 update public.private_dm_media a set cleanup_claim=claim_id,cleanup_claimed_at=now()
 from candidates c where a.id=c.id and claim_id is not null returning a.id
) select id from claimed
$$;

create or replace function public.complete_dm_media_cleanup(asset uuid,claim_id uuid) returns boolean language plpgsql set search_path=public as $$
declare changed integer;
begin
 update public.private_dm_media set state='removed',removed_at=now(),cleanup_claim=null,cleanup_claimed_at=null where id=asset and cleanup_claim=claim_id and not report_hold and state<>'removed';
 get diagnostics changed=row_count;
 return changed=1;
end $$;

revoke execute on function public.claim_dm_media_cleanup(integer,uuid),public.complete_dm_media_cleanup(uuid,uuid),public.finalize_dm_attachment(uuid,uuid),public.report_received_dm(uuid,uuid,text,text) from public;
