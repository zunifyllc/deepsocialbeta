import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAuth } from "@/lib/auth-middleware";

type AdminAccountRow = { id:string; username:string; display_name:string|null; bio:string|null; location:string|null; website:string|null; avatar_url:string|null; banner_url:string|null; is_verified:boolean; account_type:"official"|"managed"; post_count:number };
type AdminPostRow = { id:string; content:string; media_urls:string[]|null; status:string; created_at:string; edited_at:string|null };

function normalizeSafeHttpUrl(raw: string | null | undefined, fieldLabel: string, allowBareDomain = false): string | null {
  const trimmed = raw?.trim() ?? "";
  if (!trimmed) return null;
  const candidate = allowBareDomain && !/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed) ? `https://${trimmed}` : trimmed;
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error(`Invalid ${fieldLabel}. Use a valid http:// or https:// URL.`);
  }
  if (!["https:", "http:"].includes(parsed.protocol) || parsed.username || parsed.password || !parsed.hostname.includes(".")) {
    throw new Error(`Invalid ${fieldLabel}. Only safe HTTP(S) URLs are allowed.`);
  }
  return parsed.toString();
}

const profilePatch = z.object({
  display_name: z.string().trim().max(50).nullable().optional(),
  bio: z.string().trim().max(160).nullable().optional(),
  location: z.string().trim().max(30).nullable().optional(),
  website: z.string().trim().max(100).nullable().optional(),
  avatar_url: z.string().trim().max(500).nullable().optional(),
  banner_url: z.string().trim().max(500).nullable().optional(),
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
   const normalizedPatch: Record<string, string | null> = {};
   for (const [key, raw] of Object.entries(data.patch)) {
     if (key === "website") {
       normalizedPatch[key] = normalizeSafeHttpUrl(raw as string | null | undefined, "website URL", true);
     } else if (key === "avatar_url") {
       normalizedPatch[key] = normalizeSafeHttpUrl(raw as string | null | undefined, "avatar URL", false);
     } else if (key === "banner_url") {
       normalizedPatch[key] = normalizeSafeHttpUrl(raw as string | null | undefined, "banner URL", false);
     } else {
       const trimmed = typeof raw === "string" ? raw.trim() : raw;
       normalizedPatch[key] = trimmed ? trimmed : null;
     }
   }
   const cols=Object.keys(normalizedPatch);
   const {one}=await import("./neon/core.server");
   const row=await one<{id:string;username:string;display_name:string|null;bio:string|null;location:string|null;website:string|null;avatar_url:string|null;banner_url:string|null}>(`update public.profiles set ${cols.map((c,i)=>`${c}=$${i+2}`).join(",")},updated_at=now()
     where id=$1::uuid returning id,username,display_name,bio,location,website,avatar_url,banner_url`,
     [data.profileId,...cols.map(c=>normalizedPatch[c]??null)]);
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

export const adminBulkCreateManagedPosts = createServerFn({method:"POST"})
 .middleware([requireAuth])
 .validator(input=>z.object({
   items: z.array(z.object({
     profileId: z.string().uuid(),
     content: z.string().trim().min(1).max(280),
   })).min(1).max(60),
 }).parse(input))
 .handler(async({data,context})=>{
   await assertAdmin(context.userId);
   const {one,q}=await import("./neon/core.server");
   const allowedRows=await q<{id:string;username:string}>(
     `select p.id,p.username from public.profiles p
      left join public.managed_page_accounts m on m.profile_id=p.id
      where m.profile_id is not null or p.username in ('deepsocial','deepsocialsupport')`
   );
   const allowedMap=new Map(allowedRows.map(r=>[r.id,r.username]));
   const published:Array<{profileId:string;username:string;postId:string}>=[];
   const failed:Array<{profileId:string;error:string}>=[];
   for(const item of data.items){
     const username=allowedMap.get(item.profileId);
     if(!username){
       failed.push({profileId:item.profileId,error:"This account is outside the managed-account control scope"});
       continue;
     }
     try{
       const post=await one<{id:string}>(`insert into public.posts(author_id,content,media_urls,status)
         values($1::uuid,$2,'{}','published') returning id`,[item.profileId,item.content]);
       if(post?.id){
         await audit(context.userId,item.profileId,"post.bulk_create",{postId:post.id});
         published.push({profileId:item.profileId,username,postId:post.id});
       }else{
         failed.push({profileId:item.profileId,error:"Post insert returned no row"});
       }
     }catch(err){
       failed.push({profileId:item.profileId,error:err instanceof Error?err.message:"Failed to publish post"});
     }
   }
   return {publishedCount:published.length,failedCount:failed.length,published,failed};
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
