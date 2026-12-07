import {createServerFn} from "@tanstack/react-start";
import {z} from "zod";
import {requireAuth} from "./auth-middleware";
import type {ReactionState} from "./reactions";
const choice=z.enum(["love","laugh","wow","sad","angry","celebrate"]);
export const getReactionState=createServerFn({method:"POST"}).middleware([requireAuth]).validator(v=>z.object({postId:z.string().uuid()}).parse(v)).handler(async({context,data})=>{
 const {one}=await import("./neon/core.server");const row=await one<{state:ReactionState|null}>("select public.read_post_reaction($1::uuid,$2::uuid) as state",[data.postId,context.userId]);if(!row?.state)throw new Error("Reaction unavailable");return row.state;
});
export const setReaction=createServerFn({method:"POST"}).middleware([requireAuth]).validator(v=>z.object({postId:z.string().uuid(),reaction:choice.nullable()}).parse(v)).handler(async({context,data})=>{
 await (await import("./neon/safety.server")).consumeSocialQuota(context.userId,"like");
 const {one}=await import("./neon/core.server");const row=await one<{state:ReactionState|null}>("select public.set_post_reaction($1::uuid,$2::uuid,$3::text) as state",[data.postId,context.userId,data.reaction]);if(!row?.state)throw new Error("Reaction unavailable");return row.state;
});
