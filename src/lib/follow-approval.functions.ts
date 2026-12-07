import {createServerFn} from "@tanstack/react-start";
import {z} from "zod";
import {requireAuth} from "./auth-middleware";
export const getFollowApproval=createServerFn({method:"POST"}).middleware([requireAuth]).handler(async({context})=>{
 const {one}=await import("./neon/core.server");return (await one<{require_approval:boolean}>("select require_approval from public.follow_approval_settings where user_id=$1::uuid",[context.userId]))?.require_approval??false;
});
export const saveFollowApproval=createServerFn({method:"POST"}).middleware([requireAuth]).validator(v=>z.object({enabled:z.boolean()}).parse(v)).handler(async({context,data})=>{
 const {one}=await import("./neon/core.server");const row=await one<{enabled:boolean}>("select public.set_follow_approval($1::uuid,$2::boolean) as enabled",[context.userId,data.enabled]);if(!row)throw new Error("Could not update settings");return row.enabled;
});
export type IncomingFollowRequest={id:string;username:string;display_name:string|null;avatar_url:string|null;created_at:string};
export const listFollowRequests=createServerFn({method:"POST"}).middleware([requireAuth]).validator(v=>z.object({page:z.number().int().min(0).max(10000)}).parse(v)).handler(async({context,data})=>{
 const {q}=await import("./neon/core.server");const rows=await q<IncomingFollowRequest>(`select p.id,p.username,p.display_name,p.avatar_url,r.created_at from public.follow_requests r join public.profiles p on p.id=r.requester_id where r.target_id=$1::uuid and r.status='pending' and not exists(select 1 from public.blocked_users b where (b.blocked_by=$1::uuid and b.blocked_user_id=p.id) or (b.blocked_by=p.id and b.blocked_user_id=$1::uuid)) order by r.created_at desc,r.requester_id desc limit 21 offset $2`,[context.userId,data.page*20]);return {items:rows.slice(0,20),more:rows.length>20};
});
export const respondFollowRequest=createServerFn({method:"POST"}).middleware([requireAuth]).validator(v=>z.object({requesterId:z.string().uuid(),accept:z.boolean()}).parse(v)).handler(async({context,data})=>{
 await (await import("./neon/safety.server")).consumeSocialQuota(context.userId,"follow");const {one}=await import("./neon/core.server");const row=await one<{ok:boolean}>("select public.respond_follow_request($1::uuid,$2::uuid,$3::boolean) as ok",[context.userId,data.requesterId,data.accept]);if(!row?.ok)throw new Error("Request unavailable");return {ok:true};
});