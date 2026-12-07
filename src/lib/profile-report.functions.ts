import {createServerFn} from "@tanstack/react-start";
import {z} from "zod";
import {requireAuth} from "./auth-middleware";
export const reportProfile=createServerFn({method:"POST"}).middleware([requireAuth]).validator(v=>z.object({userId:z.string().uuid(),reason:z.enum(["spam","harassment","impersonation","hate","violence","sexual_content","other"]),details:z.string().trim().max(500).default("")}).parse(v)).handler(async({data,context})=>{
 await (await import("./neon/safety.server")).consumeSocialQuota(context.userId,"report");
 const {one}=await import("./neon/core.server");
 const row=await one<{reported:boolean}>("select public.submit_profile_report($1::uuid,$2::uuid,$3,$4) as reported",[context.userId,data.userId,data.reason,data.details]);if(!row?.reported)throw new Error("Profile unavailable or already reported");return {ok:true};
});
export type ProfileReport={id:string;target_id:string|null;username:string|null;display_name:string|null;reason:string;details:string;status:string;created_at:string};
export const listProfileReports=createServerFn({method:"POST"}).middleware([requireAuth]).validator(v=>z.object({page:z.number().int().min(0).max(10000),status:z.enum(["pending","reviewed","dismissed"])}).parse(v)).handler(async({data,context})=>{
 const {hasAdminRole}=await import("./neon/features.server");if(!await hasAdminRole(context.userId))throw new Response("Forbidden",{status:403});
 const {q}=await import("./neon/core.server");return q<ProfileReport>(`select r.id,r.target_id,p.username,p.display_name,r.reason,r.details,r.status,r.created_at from public.profile_reports r left join public.profiles p on p.id=r.target_id where r.status=$1 order by r.created_at desc,r.id desc limit 25 offset $2`,[data.status,data.page*25]);
});
export const reviewProfileReport=createServerFn({method:"POST"}).middleware([requireAuth]).validator(v=>z.object({id:z.string().uuid(),status:z.enum(["reviewed","dismissed"])}).parse(v)).handler(async({data,context})=>{
 const {hasAdminRole}=await import("./neon/features.server");if(!await hasAdminRole(context.userId))throw new Response("Forbidden",{status:403});
 const {one}=await import("./neon/core.server");const row=await one(`with changed as (update public.profile_reports set status=$2,reviewed_at=now(),reviewed_by=$3::uuid where id=$1::uuid and status='pending' returning id) insert into public.moderation_audit_log(actor_id,target_id,action,reason) select $3::uuid,id,case when $2='reviewed' then 'report_reviewed' else 'report_dismissed' end,'Profile report' from changed returning id`,[data.id,data.status,context.userId]);if(!row)throw new Error("Report unavailable");return {ok:true};
});
