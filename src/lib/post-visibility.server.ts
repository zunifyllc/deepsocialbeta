import {one} from "./neon/core.server";
export async function assertPublishedPostVisible(postId:string,viewer:string|null){
 const row=await one<{allowed:boolean}>("select public.can_view_published_post($1::uuid,$2::uuid) as allowed",[postId,viewer]);if(!row?.allowed)throw new Error("Post not found");
}
export async function assertPollVisible(pollId:string,viewer:string|null){
 const row=await one<{allowed:boolean}>("select public.can_view_published_post(post_id,$2::uuid) as allowed from public.polls where id=$1::uuid",[pollId,viewer]);if(!row?.allowed)throw new Error("Poll not found");
}