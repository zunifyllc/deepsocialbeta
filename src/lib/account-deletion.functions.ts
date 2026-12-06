import {createServerFn} from "@tanstack/react-start";
import {z} from "zod";
import {requireAuth} from "@/lib/auth-middleware";

export type DeletionRequest={status:"pending"|"in_review"|"cancelled"|"processing";requested_at:string;updated_at:string};
export const getMyDeletionRequest=createServerFn({method:"GET"}).middleware([requireAuth]).handler(async({context})=>{
 const {one}=await import("./neon/core.server");
 return one<DeletionRequest>("select status,requested_at,updated_at from public.account_deletion_requests where user_id=$1::uuid",[context.userId]);
});
export const requestAccountDeletion=createServerFn({method:"POST"}).middleware([requireAuth])
 .validator(input=>z.object({confirmation:z.literal("DELETE MY ACCOUNT")}).parse(input))
 .handler(async({context})=>{
 const {one}=await import("./neon/core.server");
 return one<DeletionRequest>(`insert into public.account_deletion_requests as r(user_id) values($1::uuid)
 on conflict(user_id) do update set status=case when r.status='cancelled' then 'pending' else r.status end,
 requested_at=case when r.status='cancelled' then now() else r.requested_at end,
 updated_at=case when r.status='cancelled' then now() else r.updated_at end,
 reviewed_by=case when r.status='cancelled' then null else r.reviewed_by end
 returning status,requested_at,updated_at`,[context.userId]);
});
export const cancelMyDeletionRequest=createServerFn({method:"POST"}).middleware([requireAuth]).handler(async({context})=>{
 const {one}=await import("./neon/core.server");
 const row=await one<DeletionRequest>(`update public.account_deletion_requests set status='cancelled',updated_at=now()
 where user_id=$1::uuid and status in ('pending','in_review') and not exists(select 1 from public.account_erasure_jobs j where j.user_id=$1::uuid) returning status,requested_at,updated_at`,[context.userId]);
 if(!row)throw new Error("No active deletion request.");
 return row;
});
export const listDeletionRequests=createServerFn({method:"GET"}).middleware([requireAuth])
 .validator(input=>z.object({page:z.number().int().min(0).max(10000).default(0)}).parse(input??{}))
 .handler(async({context,data})=>{
 const {hasAdminRole}=await import("./neon/features.server");
 if(!await hasAdminRole(context.userId))throw new Response("Forbidden",{status:403});
 const {q}=await import("./neon/core.server");
 return q<DeletionRequest&{user_id:string;username:string;erasure_state:string|null}>(`select r.user_id,r.status,r.requested_at,r.updated_at,p.username,j.state as erasure_state
 from public.account_deletion_requests r join public.profiles p on p.id=r.user_id left join public.account_erasure_jobs j on j.user_id=r.user_id
 where r.status in ('pending','in_review','processing') order by r.requested_at,r.user_id limit 26 offset $1`,[data.page*25]);
});
export const reviewDeletionRequest=createServerFn({method:"POST"}).middleware([requireAuth])
 .validator(input=>z.object({userId:z.string().uuid()}).parse(input))
 .handler(async({context,data})=>{
 const {hasAdminRole}=await import("./neon/features.server");
 if(!await hasAdminRole(context.userId))throw new Response("Forbidden",{status:403});
 const {one}=await import("./neon/core.server");
 const row=await one(`update public.account_deletion_requests set status='in_review',reviewed_by=$2::uuid,updated_at=now()
 where user_id=$1::uuid and status='pending' returning user_id`,[data.userId,context.userId]);
 if(!row)throw new Error("Request no longer pending.");
 return {success:true};
});

/** Read-only impact inventory. No deletes and no provider credentials are exposed. */
export const getDeletionImpact=createServerFn({method:"GET"}).middleware([requireAuth])
 .validator(input=>z.object({userId:z.string().uuid()}).parse(input))
 .handler(async({context,data})=>{
 const {hasAdminRole}=await import("./neon/features.server");
 if(!await hasAdminRole(context.userId))throw new Response("Forbidden",{status:403});
 const {one}=await import("./neon/core.server");
 const result=await one<{blockers:string[];posts:number;other_replies:number;messages:number;conversations:number;uploads:number;legacy_media_refs:number;is_admin:boolean}>(`
 with recursive affected_posts(id,author_id) as (
 select p.id,p.author_id from public.posts p where p.author_id=$1::uuid
 union
 select p.id,p.author_id from public.posts p join affected_posts a on p.parent_post_id=a.id
 )
 select public.account_erasure_blockers($1::uuid) as blockers,(select count(*)::int from affected_posts where author_id=$1::uuid) as posts,
 (select count(*)::int from affected_posts where author_id<>$1::uuid) as other_replies,
 (select count(*)::int from public.messages where sender_id=$1::uuid) as messages,
 (select count(*)::int from public.conversations where $1::uuid=any(participants)) as conversations,
 (select count(*)::int from public.media_assets where owner_id=$1::uuid) as uploads,
 (select count(*)::int from public.posts p cross join lateral unnest(p.media_urls) m(url) where p.author_id=$1::uuid and m.url !~* '^https?://') as legacy_media_refs,
 exists(select 1 from public.user_roles where user_id=$1::uuid and role='admin') as is_admin
 where exists(select 1 from public.account_deletion_requests where user_id=$1::uuid and status in ('pending','in_review','processing'))`,[data.userId]);
 if(!result)throw new Error("No active deletion request.");
 return result;
 });
