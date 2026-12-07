import {useInfiniteQuery} from "@tanstack/react-query";
import {getFeedPage,type FeedPageInput,type FeedCursor} from "@/lib/feed-page.functions";
import {useAuth} from "@/hooks/use-auth";
export function useFeedPages(key:readonly unknown[],input:Omit<FeedPageInput,"cursor">,enabled=true){
 const {user,isLoading}=useAuth();
 const result=useInfiniteQuery({queryKey:[...key,user?.id??"guest"],initialPageParam:null as FeedCursor|null,queryFn:({pageParam})=>getFeedPage({data:{...input,cursor:pageParam}}),getNextPageParam:p=>p.next??undefined,enabled:enabled&&!isLoading});
 const seen=new Set<string>();
 const items=(result.data?.pages.flatMap(p=>p.items)??[]).filter(p=>{const key=p.feedKey??p.id;if(seen.has(key))return false;seen.add(key);return true;});
 return {...result,items};
}
