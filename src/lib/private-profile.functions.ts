import {createServerFn} from "@tanstack/react-start";
import {z} from "zod";
import {requireAuth} from "./auth-middleware";
const enabled=()=>process.env["PRIVATE_PROFILE_PREVIEW_ENABLED"]==="true"&&process.env["VERCEL_ENV"]==="preview";
export const getPrivateProfileSettings=createServerFn({method:"POST"}).middleware([requireAuth]).handler(async({context})=>{
 if(!enabled())return {available:false,privateProfile:false};
 const {one}=await import("./neon/core.server");
 return {available:true,privateProfile:(await one<{followers_only:boolean}>("select followers_only from public.profile_content_privacy where user_id=$1::uuid",[context.userId]))?.followers_only===true};
});
export const setPrivateProfile=createServerFn({method:"POST"}).middleware([requireAuth]).validator(v=>z.object({enabled:z.boolean()}).parse(v)).handler(async({data,context})=>{
 if(!enabled())throw new Error("Private profile preview unavailable");
 const {one}=await import("./neon/core.server");const row=await one<{result:string}>("select public.set_private_profile_preview($1::uuid,$2::boolean) as result",[context.userId,data.enabled]);return {result:row?.result??"unavailable"};
});
export const removeFollower=createServerFn({method:"POST"}).middleware([requireAuth]).validator(v=>z.object({followerId:z.string().uuid()}).parse(v)).handler(async({data,context})=>{
 if(!enabled())throw new Error("Private profile preview unavailable");
 const {one}=await import("./neon/core.server");return {removed:(await one<{removed:boolean}>("select public.remove_my_follower($1::uuid,$2::uuid) as removed",[context.userId,data.followerId]))?.removed===true};
});
export const getMyFollowersForPrivacy=createServerFn({method:"POST"}).middleware([requireAuth]).validator(v=>z.object({page:z.number().int().min(0).max(10000)}).parse(v)).handler(async({data,context})=>{
 if(!enabled())return {items:[],more:false};
 const {q}=await import("./neon/core.server");const rows=await q<{id:string;username:string;display_name:string|null;avatar_url:string|null}>(`select p.id,p.username,p.display_name,p.avatar_url from public.follows f join public.profiles p on p.id=f.follower_id where f.following_id=$1::uuid order by f.created_at desc,f.id desc limit 21 offset $2`,[context.userId,data.page*20]);return {items:rows.slice(0,20),more:rows.length>20};
});