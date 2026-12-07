import {createServerFn} from "@tanstack/react-start";
import {z} from "zod";
import {requireAuth} from "./auth-middleware";
import {PUBLIC_DEFAULTS,type PlatformSettings,type PublicPlatformSettings} from "./platform-settings.types";
const input=z.object({display_name:z.string().trim().min(1).max(40),announcement:z.string().trim().max(280),ads_enabled:z.boolean(),small_enabled:z.boolean(),rectangle_enabled:z.boolean(),small_interval:z.number().int().min(5).max(100),rectangle_interval:z.number().int().min(10).max(100),maintenance_message:z.string().trim().min(1).max(280)});
async function admin(userId:string){if(!await (await import("./neon/features.server")).hasAdminRole(userId))throw new Response("Forbidden",{status:403});}
export const getPublicPlatformSettings=createServerFn({method:"GET"}).handler(async():Promise<PublicPlatformSettings>=>{
 try{const r=await (await import("./platform-settings.server")).readPlatformSettings();if(!r)return PUBLIC_DEFAULTS;
 return {display_name:r.display_name,announcement:r.announcement,ads_enabled:r.ads_enabled,small_enabled:r.small_enabled,rectangle_enabled:r.rectangle_enabled,small_interval:r.small_interval,rectangle_interval:r.rectangle_interval};}catch{return PUBLIC_DEFAULTS;}
});
export const getAdminPlatformSettings=createServerFn({method:"POST"}).middleware([requireAuth]).handler(async({context})=>{await admin(context.userId);return (await import("./platform-settings.server")).readPlatformSettings();});
export const savePlatformSettings=createServerFn({method:"POST"}).middleware([requireAuth]).validator(v=>z.object({revision:z.number().int().nonnegative(),settings:input}).parse(v)).handler(async({context,data})=>{
 await admin(context.userId);const {one}=await import("./neon/core.server");const r=await one<{settings:PlatformSettings}>("select public.update_platform_settings($1::uuid,$2::int,$3::jsonb) as settings",[context.userId,data.revision,JSON.stringify(data.settings)]);if(!r)throw new Error("Save failed");return r.settings;
});
export const changeMaintenance=createServerFn({method:"POST"}).middleware([requireAuth]).validator(v=>z.object({revision:z.number().int().nonnegative(),minutes:z.union([z.literal(0),z.literal(15),z.literal(30),z.literal(60),z.literal(120)])}).parse(v)).handler(async({context,data})=>{
 await admin(context.userId);const {one}=await import("./neon/core.server");const r=await one<{settings:PlatformSettings}>("select public.change_platform_maintenance($1::uuid,$2::int,$3::int) as settings",[context.userId,data.revision,data.minutes]);if(!r)throw new Error("Save failed");return r.settings;
});
export type SettingsAudit={id:string;actor_username:string;action:string;created_at:string;previous_values:Record<string,string|number|boolean|null>;new_values:Record<string,string|number|boolean|null>};
export const listPlatformAudit=createServerFn({method:"POST"}).middleware([requireAuth]).validator(v=>z.object({page:z.number().int().min(0).max(1000)}).parse(v)).handler(async({context,data})=>{
 await admin(context.userId);const {q}=await import("./neon/core.server");const rows=await q<SettingsAudit>("select id,actor_username,action,created_at,previous_values,new_values from public.platform_settings_audit order by created_at desc,id desc limit 21 offset $1",[data.page*20]);return {items:rows.slice(0,20),more:rows.length>20};
});
