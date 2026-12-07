import {createServerFn} from "@tanstack/react-start";
import {z} from "zod";
import {requireAuth} from "./auth-middleware";

export type FollowListKind="followers"|"following";
export type FollowListPrivacy={hide_followers:boolean;hide_following:boolean};
export type FollowListUser={id:string;username:string;display_name:string|null;avatar_url:string|null;bio:string|null;is_verified:boolean;following:boolean};
export type FollowListResult={visibility:"visible"|"hidden"|"unavailable";users:FollowListUser[];hasMore:boolean};

// POST reads avoid shared URL caching. Identity is resolved only from Neon Auth.
export const getFollowList=createServerFn({method:"POST"}).middleware([requireAuth])
 .validator(input=>z.object({userId:z.string().uuid(),kind:z.enum(["followers","following"]),page:z.number().int().min(0).max(10000).default(0)}).parse(input))
 .handler(async({data,context}):Promise<FollowListResult>=>{
  const {one}=await import("./neon/core.server");
  const access=await one<{allowed:boolean}>("select public.can_view_author_content($1::uuid,$2::uuid) as allowed",[data.userId,context.userId]);
  if(!access?.allowed)return {visibility:"hidden",users:[],hasMore:false};
  const row=await one<{result:Omit<FollowListResult,"hasMore">}>("select public.read_follow_list($1::uuid,$2::uuid,$3::text,$4::integer) as result",[data.userId,context.userId,data.kind,data.page]);
  if(!row||row.result.visibility!=="visible")return {visibility:row?.result.visibility??"unavailable",users:[],hasMore:false};
  return {visibility:"visible",users:row.result.users.slice(0,20),hasMore:row.result.users.length>20};
 });
export const getMyFollowListPrivacy=createServerFn({method:"POST"}).middleware([requireAuth]).handler(async({context}):Promise<FollowListPrivacy>=>{
 const {one}=await import("./neon/core.server");
 return await one<FollowListPrivacy>("select hide_followers,hide_following from public.follow_list_privacy where user_id=$1::uuid",[context.userId])??{hide_followers:false,hide_following:false};
});
export const setMyFollowListPrivacy=createServerFn({method:"POST"}).middleware([requireAuth])
 .validator(input=>z.object({kind:z.enum(["followers","following"]),hidden:z.boolean()}).parse(input))
 .handler(async({data,context}):Promise<FollowListPrivacy>=>{
 const {one}=await import("./neon/core.server");
 const row=await one<FollowListPrivacy>(`insert into public.follow_list_privacy as p(user_id,hide_followers,hide_following)
 values($1::uuid,case when $2='followers' then $3 else false end,case when $2='following' then $3 else false end)
 on conflict(user_id) do update set hide_followers=case when $2='followers' then $3 else p.hide_followers end,
 hide_following=case when $2='following' then $3 else p.hide_following end,updated_at=now()
 returning hide_followers,hide_following`,[context.userId,data.kind,data.hidden]);
 if(!row)throw new Error("Could not save list privacy");
 return row;
 });
