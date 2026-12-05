import {createServerFn} from "@tanstack/react-start";
import {z} from "zod";
import {requireAuth} from "@/lib/auth-middleware";

export const setSocialSuspension=createServerFn({method:"POST"}).middleware([requireAuth])
 .validator(input=>z.object({userId:z.string().uuid(),active:z.boolean(),reason:z.string().trim().min(1).max(500)}).parse(input))
 .handler(async({data,context})=>{
  const {hasAdminRole}=await import("./neon/features.server");
  if(!await hasAdminRole(context.userId))throw new Response("Forbidden",{status:403});
  if(data.userId===context.userId||await hasAdminRole(data.userId))throw new Error("Administrators cannot be suspended here.");
  const {one}=await import("./neon/core.server");
  const result=await one(`with changed as (
   insert into public.social_suspensions(user_id,active,reason,updated_by)
   select p.id,$2,$3,$4::uuid from public.profiles p
   where p.id=$1::uuid and not exists(select 1 from public.user_roles where user_id=p.id and role='admin')
   on conflict(user_id) do update set active=excluded.active,reason=excluded.reason,updated_at=now(),updated_by=excluded.updated_by
   returning user_id
  ) insert into public.moderation_audit_log(actor_id,target_id,action,reason)
   select $4::uuid,user_id,case when $2 then 'suspend_social' else 'restore_social' end,$3 from changed returning id`,
   [data.userId,data.active,data.reason,context.userId]);
  if(!result)throw new Error("Account unavailable.");
  return {success:true};
 });
export const listModerationAudit=createServerFn({method:"GET"}).middleware([requireAuth])
 .validator(input=>z.object({page:z.number().int().min(0).max(10000).default(0)}).parse(input??{}))
 .handler(async({data,context})=>{
  const {hasAdminRole}=await import("./neon/features.server");
  if(!await hasAdminRole(context.userId))throw new Response("Forbidden",{status:403});
  const {q}=await import("./neon/core.server");
  return q<{id:string;action:string;reason:string;created_at:string;actor:string|null;target_id:string}>(`select l.id,l.action,l.reason,l.created_at,p.username as actor,l.target_id
   from public.moderation_audit_log l left join public.profiles p on p.id=l.actor_id
   order by l.created_at desc,l.id desc limit 25 offset $1`,[data.page*25]);
 });
