import {q} from "./core.server";
import {POST_COLUMNS,FROM_POSTS} from "./posts.server";
import type {FeedPageInput} from "../feed-page.functions";
export async function readFeedPage(input:FeedPageInput,viewer:string|null,hidden:string[]){
 const c=input.cursor;
 const rows=await q<import("../feed-page.functions").FeedPageRow>(`
 with events as (
 select p.id as event_id,p.id as post_id,p.created_at as event_at,0 as kind
 from public.posts p
 where p.status='published' and public.can_view_published_post(p.id,$4::uuid) and not(p.author_id=any($1::uuid[]))
 and (case when $2='replies' then p.parent_post_id is not null else p.parent_post_id is null end)
 and ($2 not in ('profile','replies','media') or p.author_id=$3::uuid)
 and ($2<>'media' or cardinality(p.media_urls)>0)
 and ($2<>'following' or p.author_id=$4::uuid or exists(select 1 from public.follows f where f.follower_id=$4::uuid and f.following_id=p.author_id))
 and ($2<>'hashtag' or p.content ~* $5)
 and $2<>'reposts'
 union all
 select r.id,r.post_id,r.created_at,1
 from public.reposts r join public.posts p on p.id=r.post_id
 where $2 in ('global','for-you','following','reposts') and p.status='published'
 and public.can_view_published_post(p.id,$4::uuid) and public.can_view_author_content(r.user_id,$4::uuid)
 and not(p.author_id=any($1::uuid[])) and not(r.user_id=any($1::uuid[]))
 and ($2<>'reposts' or r.user_id=$3::uuid)
 and ($2<>'following' or r.user_id=$4::uuid or exists(select 1 from public.follows f where f.follower_id=$4::uuid and f.following_id=r.user_id))
 ), page as (
 select * from events where $6::timestamptz is null or (event_at,kind,event_id)<($6::timestamptz,$7::integer,$8::uuid)
 order by event_at desc,kind desc,event_id desc limit 21
 )
 select ${POST_COLUMNS},e.event_id::text,e.kind,to_char(e.event_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as event_time,
 case when e.kind=1 then jsonb_build_object('id',r.id,'reposted_at',r.created_at,'quote_content',r.quote_content,'repostedBy',jsonb_build_object('id',u.id,'username',u.username,'display_name',u.display_name,'avatar_url',u.avatar_url,'is_verified',u.is_verified)) else null end as repost
 ${FROM_POSTS} join page e on e.post_id=p.id
 left join public.reposts r on e.kind=1 and r.id=e.event_id left join public.profiles u on u.id=r.user_id
 order by e.event_at desc,e.kind desc,e.event_id desc`,[hidden,input.mode,input.userId??null,viewer,input.hashtag?`(^|[^A-Za-z0-9_])#${input.hashtag}($|[^A-Za-z0-9_])`:null,c?.time??null,c?.kind??null,c?.id??null]);
 const page=rows.slice(0,20),last=page.at(-1);
 return {items:page.map(({event_id,kind,event_time,...post})=>({...post,feedKey:(kind===1?"repost-":"post-")+event_id})),next:rows.length>20&&last?{time:last.event_time,kind:last.kind,id:last.event_id}:null};
}
