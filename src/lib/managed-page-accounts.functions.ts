import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAuth } from "@/lib/auth-middleware";

async function assertOwner(userId:string) {
  const {hasAdminRole}=await import("./neon/features.server");
  if (!process.env["ADMIN_BOOTSTRAP_USER_ID"] || userId!==process.env["ADMIN_BOOTSTRAP_USER_ID"] || !(await hasAdminRole(userId))) throw new Response("Forbidden",{status:403});
}
export const getManagedPageAccounts=createServerFn({method:"GET"})
  .middleware([requireAuth])
  .handler(async ({context})=>{
    await assertOwner(context.userId);
    const {q}=await import("./neon/core.server");
    return q<{id:string;username:string;display_name:string|null;email:string}>(`select p.id,p.username,p.display_name,m.email from public.managed_page_accounts m join public.profiles p on p.id=m.profile_id where not p.is_verified order by p.username`);
  });
export const getManagedPageResetTarget=createServerFn({method:"POST"})
  .middleware([requireAuth])
  .validator(input=>z.object({id:z.string().uuid()}).parse(input))
  .handler(async ({context,data})=>{
    await assertOwner(context.userId);
    const {one}=await import("./neon/core.server");
    const target=await one<{email:string}>(`select m.email from public.managed_page_accounts m join public.profiles p on p.id=m.profile_id where m.profile_id=$1::uuid and not p.is_verified`,[data.id]);
    if(!target)throw new Response("Not a managed page",{status:404});
    return target;
  });
