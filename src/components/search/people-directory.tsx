import {PinnedPlatformAccounts} from "@/components/layout/pinned-platform-accounts";
import {platformIdentityLabel} from "@/lib/platform-identity";
import { VerificationBadge } from "@/components/ui/verification-badge";
import {Link} from "@tanstack/react-router";
import {useQuery} from "@tanstack/react-query";
import {useServerFn} from "@tanstack/react-start";
import {findPeople} from "@/lib/search.functions";
import {useAuth} from "@/hooks/use-auth";
import {FollowButton} from "@/components/profile/follow-button";
import {Button} from "@/components/ui/button";
import {Users} from "lucide-react";

export function PeopleDirectory({query,page,onPageChange}:{query:string;page:number;onPageChange:(page:number)=>void}){
 const {user}=useAuth(),fetchPeople=useServerFn(findPeople);
 const {data,isLoading,isError,refetch}=useQuery({queryKey:["people-directory",user?.id??"anonymous",query,page],queryFn:()=>fetchPeople({data:{query,page}})});
 return <section aria-label="People directory">
 <PinnedPlatformAccounts/>
 <div className="border-b border-border px-4 py-3"><h2 className="text-lg font-bold">{query?`People matching “${query}”`:"Discover people"}</h2><p className="text-sm text-muted-foreground">{query?"Search public names, usernames and bios.":"Find accounts you may want to follow."}</p></div>
 {isLoading?<p className="p-6 text-muted-foreground">Finding people…</p>:isError?<div role="alert" className="p-6">Could not load people. <Button variant="outline" onClick={()=>void refetch()}>Retry</Button></div>:!data?.users.length?<div className="flex flex-col items-center gap-3 p-8 text-center text-muted-foreground"><Users className="h-10 w-10"/><p>{query?"No matching users. Try a different name or username.":"No more suggestions. Search for someone by name."}</p></div>:data.users.map(p=><article key={p.id} className="flex items-center gap-3 border-b border-border p-4">
 <Link to="/$username" params={{username:p.username}} className="flex min-w-0 flex-1 items-center gap-3">
 <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted font-bold">{p.avatar_url?<img src={p.avatar_url} alt="" loading="lazy" className="h-full w-full object-cover"/>:(p.display_name??p.username).slice(0,1).toUpperCase()}</div>
 <div className="min-w-0"><p className="truncate font-bold">{p.display_name??p.username}<VerificationBadge profileId={p.id} verified={p.is_verified} className="ml-1"/></p><p className="truncate text-sm text-muted-foreground">@{p.username}</p>{platformIdentityLabel(p.id,p.is_verified)&&<div className="mt-1"><VerificationBadge profileId={p.id} verified={p.is_verified} showLabel/></div>}{p.bio&&<p className="line-clamp-2 break-words text-sm">{p.bio}</p>}</div>
 </Link>{user?<FollowButton userId={p.id} initialFollowing={p.following}/>:<Link to="/auth" className="shrink-0 rounded-full border border-border px-3 py-2 text-sm font-semibold">Sign in</Link>}
 </article>)}
 {(page>0||data?.hasMore)&&<nav aria-label="People pagination" className="flex items-center justify-between p-4"><Button variant="outline" disabled={!page||isLoading} onClick={()=>onPageChange(page-1)}>Previous</Button><span className="text-sm">Page {page+1}</span><Button variant="outline" disabled={!data?.hasMore||isLoading||page>=500} onClick={()=>onPageChange(page+1)}>Next</Button></nav>}
 </section>;
}
