import {createServerFn} from "@tanstack/react-start";
import {z} from "zod";
import {requireAuth} from "./auth-middleware";
export type MessagePrivacy={incoming:"everyone"|"friends"|"nobody";share_presence:boolean};
const privacySchema=z.object({incoming:z.enum(["everyone","friends","nobody"]),share_presence:z.boolean()});
export const getMyMessagePrivacy=createServerFn({method:"POST"}).middleware([requireAuth]).handler(async({context}):Promise<MessagePrivacy>=>{
 const {one}=await import("./neon/core.server");return await one<MessagePrivacy>("select incoming,share_presence from public.message_privacy where user_id=$1::uuid",[context.userId])??{incoming:"everyone",share_presence:false};
});
export const saveMessagePrivacy=createServerFn({method:"POST"}).middleware([requireAuth]).validator(i=>privacySchema.parse(i)).handler(async({data,context})=>{
 const {one}=await import("./neon/core.server");
 const row=await one<MessagePrivacy>(`insert into public.message_privacy(user_id,incoming,share_presence) values($1::uuid,$2,$3) on conflict(user_id) do update set incoming=excluded.incoming,share_presence=excluded.share_presence returning incoming,share_presence`,[context.userId,data.incoming,data.share_presence]);
 if(!data.share_presence){const {q}=await import("./neon/core.server");await q("delete from public.message_presence where user_id=$1::uuid",[context.userId]);}return row;
});
export const heartbeatMessagePresence=createServerFn({method:"POST"}).middleware([requireAuth]).handler(async({context})=>{
 const {q}=await import("./neon/core.server");
 await q(`insert into public.message_presence as p(user_id,last_active_at) select user_id,now() from public.message_privacy where user_id=$1::uuid and share_presence on conflict(user_id) do update set last_active_at=excluded.last_active_at where p.last_active_at<now()-interval '45 seconds'`,[context.userId]);return {ok:true};
});
export const deleteMyMessage=createServerFn({method:"POST"}).middleware([requireAuth]).validator(i=>z.object({messageId:z.string().uuid()}).parse(i)).handler(async({data,context})=>{
 const {one}=await import("./neon/core.server");const row=await one<{deleted:boolean}>("select public.delete_own_dm($1::uuid,$2::uuid) as deleted",[data.messageId,context.userId]);if(!row?.deleted)throw new Error("Message unavailable");return {ok:true};
});
export const getDeletedMessageIds=createServerFn({method:"POST"}).middleware([requireAuth]).validator(i=>z.object({conversationId:z.string().uuid(),ids:z.array(z.string().uuid()).min(1).max(100)}).parse(i)).handler(async({data,context})=>{
 const {q}=await import("./neon/core.server");return (await q<{id:string}>(`select m.id from public.messages m join public.conversations c on c.id=m.conversation_id where c.id=$1::uuid and $2::uuid=any(c.participants) and m.id=any($3::uuid[]) and m.deleted_at is not null`,[data.conversationId,context.userId,data.ids])).map(r=>r.id);
});
const reasons=z.enum(["spam","harassment","hate","violence","sexual_content","other"]);
export const reportMessage=createServerFn({method:"POST"}).middleware([requireAuth]).validator(i=>z.object({messageId:z.string().uuid(),reason:reasons,details:z.string().trim().max(500).default("")}).parse(i)).handler(async({data,context})=>{
 await (await import("./neon/safety.server")).consumeSocialQuota(context.userId,"report");const {one}=await import("./neon/core.server");
 const row=await one<{reported:boolean}>("select public.report_received_dm($1::uuid,$2::uuid,$3,$4) as reported",[data.messageId,context.userId,data.reason,data.details]);if(!row?.reported)throw new Error("Message unavailable or already reported");return {ok:true};
});
export type MessageReport={id:string;reason:string;details:string;evidence:string;status:string;created_at:string;sender_username:string|null;attachment_mime?:string|null};
export const listMessageReports=createServerFn({method:"POST"}).middleware([requireAuth]).validator(i=>z.object({status:z.enum(["pending","reviewed","dismissed"]),page:z.number().int().min(0).max(10000)}).parse(i)).handler(async({data,context})=>{
 const {hasAdminRole}=await import("./neon/features.server");if(!await hasAdminRole(context.userId))throw new Response("Forbidden",{status:403});
 const {q}=await import("./neon/core.server");const {privateMediaConfigured}=await import("./private-media.server");const media=privateMediaConfigured()?"(select a.mime from public.private_dm_media a where a.id=r.reported_media_id and a.report_hold and a.state='ready')":"null";
 return q<MessageReport>(`select r.id,r.reason,r.details,r.evidence,r.status,r.created_at,p.username as sender_username,${media} as attachment_mime from public.message_reports r left join public.profiles p on p.id=r.sender_id where r.status=$1 order by r.created_at desc,r.id desc limit 25 offset $2`,[data.status,data.page*25]);
});
export const reviewMessageReport=createServerFn({method:"POST"}).middleware([requireAuth]).validator(i=>z.object({id:z.string().uuid(),status:z.enum(["reviewed","dismissed"])}).parse(i)).handler(async({data,context})=>{
 const {hasAdminRole}=await import("./neon/features.server");if(!await hasAdminRole(context.userId))throw new Response("Forbidden",{status:403});const {one}=await import("./neon/core.server");
 const row=await one(`with changed as (update public.message_reports set status=$2,reviewed_at=now(),reviewed_by=$3::uuid where id=$1::uuid and status='pending' returning id) insert into public.moderation_audit_log(actor_id,target_id,action,reason) select $3::uuid,id,case when $2='reviewed' then 'report_reviewed' else 'report_dismissed' end,'Message report' from changed returning id`,[data.id,data.status,context.userId]);if(!row)throw new Error("Report unavailable");return {ok:true};
});
