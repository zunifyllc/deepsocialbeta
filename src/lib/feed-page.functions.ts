import {createServerFn} from "@tanstack/react-start";
import {z} from "zod";
import type {Post} from "./posts.functions";
const cursor=z.object({time:z.string().datetime(),kind:z.union([z.literal(0),z.literal(1)]),id:z.string().uuid(),score:z.number().finite().optional()});
const input=z.object({mode:z.enum(["global","for-you","following","profile","replies","media","reposts","hashtag"]),userId:z.string().uuid().optional(),hashtag:z.string().regex(/^[a-z0-9_]{2,50}$/i).optional(),topics:z.array(z.string().regex(/^[a-z0-9_]{2,50}$/i)).max(10).optional(),cursor:cursor.nullish()});
export type FeedPageInput=z.infer<typeof input>;
export type FeedCursor=z.infer<typeof cursor>;
export type FeedPageRow=Post&{event_id:string;kind:0|1;event_time:string;rank_score?:number};
export const getFeedPage=createServerFn({method:"POST"}).validator(v=>input.parse(v)).handler(async({data})=>{
 const {getViewerId,getHiddenAuthorIds}=await import("./privacy-helpers.server");
 const viewer=await getViewerId();
 if(data.mode==="following"&&!viewer||["profile","replies","media","reposts"].includes(data.mode)&&!data.userId||data.mode==="hashtag"&&!data.hashtag)return {items:[] as Post[],next:null,scope:viewer??"guest"};
 const {readFeedPage}=await import("./neon/feed-page.server");
 return {...await readFeedPage(data,viewer,viewer?await getHiddenAuthorIds(viewer):[]),scope:viewer??"guest"};
});
