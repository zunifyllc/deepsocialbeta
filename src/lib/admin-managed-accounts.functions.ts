import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAuth } from "@/lib/auth-middleware";

type AdminAccountRow = { id:string; username:string; display_name:string|null; bio:string|null; location:string|null; website:string|null; avatar_url:string|null; banner_url:string|null; is_verified:boolean; account_type:"official"|"managed"; post_count:number };
type AdminPostRow = { id:string; content:string; media_urls:string[]|null; status:string; created_at:string; edited_at:string|null };

const profilePatch = z.object({
  display_name: z.string().trim().max(50).nullable().optional(),
  bio: z.string().trim().max(160).nullable().optional(),
  location: z.string().trim().max(30).nullable().optional(),
  website: z.string().trim().max(100).nullable().optional(),
  avatar_url: z.string().url().nullable().optional(),
  banner_url: z.string().url().nullable().optional(),
}).refine(v => Object.keys(v).length > 0, "Provide at least one profile field");

async function assertAdmin(userId: string) {
  const { hasAdminRole } = await import("./neon/features.server");
  if (!(await hasAdminRole(userId))) throw new Error("Admins only");
}
async function assertManagedTarget(profileId: string) {
  const { one } = await import("./neon/core.server");
  const target = await one<{id:string;username:string;display_name:string|null}>(
    `select p.id,p.username,p.display_name from public.profiles p
     where p.id=$1::uuid and (
       exists(select 1 from public.managed_page_accounts m where m.profile_id=p.id)
       or p.username in ('deepsocial','deepsocialsupport')
     )`, [profileId]);
  if (!target) throw new Error("This account is outside the managed-account control scope");
  return target;
}
async function audit(actorId:string,targetId:string,action:string,details:Record<string,unknown>={}) {
  const { q } = await import("./neon/core.server");
  await q(`insert into public.admin_managed_account_actions(actor_id,target_profile_id,action,details)
    values($1::uuid,$2::uuid,$3,$4::jsonb)`,[actorId,targetId,action,JSON.stringify(details)]);
}

export const listAdminManagedAccounts = createServerFn({method:"GET"})
 .middleware([requireAuth])
 .handler(async({context})=>{
   await assertAdmin(context.userId);
   const {q}=await import("./neon/core.server");
   return q<AdminAccountRow>(`select p.id,p.username,p.display_name,p.bio,p.location,p.website,p.avatar_url,p.banner_url,
       p.is_verified,case when m.profile_id is null then 'official' else 'managed' end as account_type,
       (select count(*)::int from public.posts po where po.author_id=p.id and po.status='published' and po.parent_post_id is null) as post_count
     from public.profiles p left join public.managed_page_accounts m on m.profile_id=p.id
     where m.profile_id is not null or p.username in ('deepsocial','deepsocialsupport')
     order by case when m.profile_id is null then 0 else 1 end,p.username`);
 });

export const listAdminAccountPosts = createServerFn({method:"GET"})
 .middleware([requireAuth])
 .validator(input=>z.object({profileId:z.string().uuid()}).parse(input))
 .handler(async({data,context})=>{
   await assertAdmin(context.userId); await assertManagedTarget(data.profileId);
   const {q}=await import("./neon/core.server");
   return q<AdminPostRow>(`select id,content,media_urls,status,created_at,edited_at
     from public.posts where author_id=$1::uuid and parent_post_id is null
     order by created_at desc limit 50`,[data.profileId]);
 });

export const adminUpdateManagedProfile = createServerFn({method:"POST"})
 .middleware([requireAuth])
 .validator(input=>z.object({profileId:z.string().uuid(),patch:profilePatch}).parse(input))
 .handler(async({data,context})=>{
   await assertAdmin(context.userId); await assertManagedTarget(data.profileId);
   for (const key of ["avatar_url","banner_url","website"] as const) {
     const value=data.patch[key];
     if(value){const u=new URL(value);if(!["https:","http:"].includes(u.protocol)||u.username||u.password)throw new Error("Only safe HTTP(S) URLs are allowed");}
   }
   const cols=Object.keys(data.patch) as (keyof typeof data.patch)[];
   const {one}=await import("./neon/core.server");
   const row=await one<{id:string;username:string;display_name:string|null;bio:string|null;location:string|null;website:string|null;avatar_url:string|null;banner_url:string|null}>(`update public.profiles set ${cols.map((c,i)=>`${c}=$${i+2}`).join(",")},updated_at=now()
     where id=$1::uuid returning id,username,display_name,bio,location,website,avatar_url,banner_url`,
     [data.profileId,...cols.map(c=>data.patch[c]??null)]);
   await audit(context.userId,data.profileId,"profile.update",{fields:cols});
   return row;
 });

export const adminCreateManagedPost = createServerFn({method:"POST"})
 .middleware([requireAuth])
 .validator(input=>z.object({profileId:z.string().uuid(),content:z.string().trim().min(1).max(280)}).parse(input))
 .handler(async({data,context})=>{
   await assertAdmin(context.userId); await assertManagedTarget(data.profileId);
   const {one}=await import("./neon/core.server");
   const post=await one<Pick<AdminPostRow,"id"|"content"|"status"|"created_at">>(`insert into public.posts(author_id,content,media_urls,status)
     values($1::uuid,$2,'{}','published') returning id,content,status,created_at`,[data.profileId,data.content]);
   await audit(context.userId,data.profileId,"post.create",{postId:post?.["id"]});
   return post;
 });

export const adminEditManagedPost = createServerFn({method:"POST"})
 .middleware([requireAuth])
 .validator(input=>z.object({profileId:z.string().uuid(),postId:z.string().uuid(),content:z.string().trim().min(1).max(280)}).parse(input))
 .handler(async({data,context})=>{
   await assertAdmin(context.userId); await assertManagedTarget(data.profileId);
   const {one}=await import("./neon/core.server");
   const post=await one<Pick<AdminPostRow,"id"|"content"|"status"|"created_at"|"edited_at">>(`update public.posts set content=$3,edited_at=now(),is_edited=true,updated_at=now()
     where id=$1::uuid and author_id=$2::uuid and parent_post_id is null
     returning id,content,status,created_at,edited_at`,[data.postId,data.profileId,data.content]);
   if(!post)throw new Error("Post not found for this managed account");
   await audit(context.userId,data.profileId,"post.edit",{postId:data.postId});
   return post;
 });

export const adminDeleteManagedPost = createServerFn({method:"POST"})
 .middleware([requireAuth])
 .validator(input=>z.object({profileId:z.string().uuid(),postId:z.string().uuid()}).parse(input))
 .handler(async({data,context})=>{
   await assertAdmin(context.userId); await assertManagedTarget(data.profileId);
   const {one}=await import("./neon/core.server");
   const post=await one<{id:string}>(`delete from public.posts where id=$1::uuid and author_id=$2::uuid and parent_post_id is null returning id`,[data.postId,data.profileId]);
   if(!post)throw new Error("Post not found for this managed account");
   await audit(context.userId,data.profileId,"post.delete",{postId:data.postId});
   return {success:true};
 });
