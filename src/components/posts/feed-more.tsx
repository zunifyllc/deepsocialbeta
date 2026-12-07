import {useEffect,useRef} from "react";
import {Button} from "@/components/ui/button";
export function FeedMore({hasNextPage,isFetchingNextPage,isFetchNextPageError,fetchNextPage}:{hasNextPage:boolean;isFetchingNextPage:boolean;isFetchNextPageError:boolean;fetchNextPage:()=>Promise<unknown>}){
 const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(!hasNextPage||isFetchingNextPage||isFetchNextPageError||!ref.current||typeof IntersectionObserver==="undefined")return;const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))void fetchNextPage();},{rootMargin:"240px"});observer.observe(ref.current);return()=>observer.disconnect();},[hasNextPage,isFetchingNextPage,isFetchNextPageError,fetchNextPage]);
 if(!hasNextPage&&!isFetchNextPageError)return null;
 return <div ref={ref} className="p-4 text-center"><Button variant="outline" disabled={isFetchingNextPage} onClick={()=>void fetchNextPage()}>{isFetchingNextPage?"Loading…":isFetchNextPageError?"Retry loading posts":"Load more"}</Button></div>;
}
