import {one} from "./core.server";

// Fixed one-minute windows, one bounded row per actor/action. All Vercel
// instances share the same atomic database counter; no process-local state.
const limits = {post:8,message:30,conversation:10,follow:30,repost:20,like:60,poll:20,report:5} as const;
export type SocialAction = keyof typeof limits;
export async function consumeSocialQuota(userId:string,action:SocialAction) {
  if(action!=="report" && await one("select 1 from public.social_suspensions where user_id=$1::uuid and active",[userId]))
    throw new Error("Social activity is suspended for this account.");
  const row=await one<{hits:number}>(`insert into public.social_rate_limits as l(user_id,action,window_start,hits)
    values($1::uuid,$2,now(),1)
    on conflict(user_id,action) do update set
    hits=case when l.window_start<=now()-interval '1 minute' then 1 else l.hits+1 end,
    window_start=case when l.window_start<=now()-interval '1 minute' then now() else l.window_start end
    where l.window_start<=now()-interval '1 minute' or l.hits<$3
    returning hits`,[userId,action,limits[action]]);
  if(!row)throw new Error("Too many requests. Please try again in a minute.");
}
