import {createServerFn} from "@tanstack/react-start";
import {requireAuth} from "./auth-middleware";
export const getNavigationUnread=createServerFn({method:"POST"}).middleware([requireAuth]).handler(async({context})=>{
 const {one}=await import("./neon/core.server");
 return (await one<{counts:{messages:number;notifications:number}}>("select public.unread_navigation_counts($1::uuid) as counts",[context.userId]))?.counts??{messages:0,notifications:0};
});
