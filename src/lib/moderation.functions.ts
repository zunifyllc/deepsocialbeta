import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAuth } from "@/lib/auth-middleware";

const reason = z.enum(["spam", "harassment", "hate", "violence", "sexual_content", "other"]);
export const reportPost = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input) => z.object({postId:z.string().uuid(),reason,details:z.string().trim().max(500).default("")}).parse(input))
  .handler(async ({data,context}) => {
    await (await import("./neon/safety.server")).consumeSocialQuota(context.userId,"report");
    const {one} = await import("./neon/core.server");
    const {getPublishedPostById} = await import("./neon/posts.server");
    const post = await getPublishedPostById(data.postId);
    if (!post) throw new Error("Post unavailable");
    const target = await one<{author_id:string}>(`select author_id from public.posts where id=$1::uuid and status='published'`,[data.postId]);
    if (!target || target.author_id === context.userId) throw new Error("Post unavailable");
    const {assertNotBlocked} = await import("./privacy-helpers.server");
    await assertNotBlocked(context.userId,target.author_id);
    await one(`insert into public.post_reports(reporter_id,post_id,reason,details)
      select $1::uuid,p.id,$3,$4 from public.posts p where p.id=$2::uuid and p.status='published' and p.author_id<>$1::uuid and public.can_view_published_post(p.id,$1::uuid)
      on conflict (reporter_id,post_id) do nothing returning id`,[context.userId,data.postId,data.reason,data.details]);
    return {success:true};
  });

export interface ReportRow {
  id:string; post_id:string|null; reason:string; details:string; status:string;
  created_at:string; reviewed_at:string|null; username:string|null; content:string|null;
}
export const listPostReports = createServerFn({method:"GET"})
  .middleware([requireAuth])
  .validator((input)=>z.object({page:z.number().int().min(0).max(10000).default(0),status:z.enum(["pending","reviewed","dismissed"]).default("pending")}).parse(input??{}))
  .handler(async ({data,context})=>{
    const {hasAdminRole}=await import("./neon/features.server");
    if(!await hasAdminRole(context.userId))throw new Response("Forbidden",{status:403});
    const {q}=await import("./neon/core.server");
    return q<ReportRow>(`select r.id,r.post_id,r.reason,r.details,r.status,r.created_at,r.reviewed_at,a.username,p.content
      from public.post_reports r left join public.posts p on p.id=r.post_id
      left join public.profiles a on a.id=p.author_id where r.status=$1
      order by r.created_at desc,r.id desc limit 25 offset $2`,[data.status,data.page*25]);
  });

export const reviewPostReport = createServerFn({method:"POST"})
  .middleware([requireAuth])
  .validator((input)=>z.object({id:z.string().uuid(),status:z.enum(["reviewed","dismissed"])}).parse(input))
  .handler(async ({data,context})=>{
    const {hasAdminRole}=await import("./neon/features.server");
    if(!await hasAdminRole(context.userId))throw new Response("Forbidden",{status:403});
    const {one}=await import("./neon/core.server");
    const updated=await one(`with changed as (update public.post_reports set status=$2,reviewed_at=now(),reviewed_by=$3::uuid
      where id=$1::uuid and status='pending' returning id)
      insert into public.moderation_audit_log(actor_id,target_id,action)
      select $3::uuid,id,case when $2='reviewed' then 'report_reviewed' else 'report_dismissed' end from changed returning id`,[data.id,data.status,context.userId]);
    if(!updated)throw new Error("Report already reviewed or unavailable");
    return {success:true};
  });
