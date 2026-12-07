import {ResilientImage} from "@/components/ui/resilient-image";
import {useState} from "react";
import {Link} from "@tanstack/react-router";
import {useQuery} from "@tanstack/react-query";
import {useServerFn} from "@tanstack/react-start";
import {Lock,CheckCircle2} from "lucide-react";
import {useAuth} from "@/hooks/use-auth";
import {getFollowList,type FollowListKind} from "@/lib/follow-lists.functions";
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from "@/components/ui/dialog";
import {Button} from "@/components/ui/button";
import {FollowButton} from "./follow-button";

export function FollowListDialog({userId,username,initialKind,onClose}:{userId:string;username:string;initialKind:FollowListKind;onClose:()=>void}){
 const {user,isLoading}=useAuth(),[kind,setKind]=useState(initialKind),[page,setPage]=useState(0);
 const get=useServerFn(getFollowList);
 const query=useQuery({queryKey:["follow-list",user?.id,userId,kind,page],queryFn:()=>get({data:{userId,kind,page}}),enabled:!!user&&!isLoading,staleTime:0,gcTime:0,refetchOnMount:"always",refetchOnWindowFocus:"always",refetchInterval:30000,retry:false});
 const result=query.data;
 return <Dialog open onOpenChange={open=>{if(!open)onClose();}}>
 <DialogContent className="flex max-h-[85dvh] w-[calc(100%-1.5rem)] max-w-lg flex-col overflow-hidden rounded-xl p-0">
 <DialogHeader className="px-4 pt-5 pr-10"><DialogTitle>@{username}</DialogTitle><DialogDescription>Followers and following</DialogDescription></DialogHeader>
 <div className="flex border-b border-border px-3" aria-label="Follow list">
 {(["followers","following"] as const).map(tab=><button key={tab} type="button" aria-pressed={kind===tab} onClick={()=>{setKind(tab);setPage(0);}} className={`flex-1 border-b-2 px-3 py-3 text-sm font-semibold capitalize ${kind===tab?"border-primary text-primary":"border-transparent text-muted-foreground hover:bg-accent"}`}>{tab}</button>)}
 </div>
 <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
 {isLoading||(!!user&&(query.isPending||query.isFetching))?<p role="status" className="p-8 text-center text-muted-foreground">Loading list…</p>:!user?<div className="space-y-3 p-6 text-center"><p>Sign in to view follow lists.</p><Button asChild><Link to="/auth" onClick={onClose}>Sign in</Link></Button></div>:query.isError?<div className="p-6 text-center"><p role="alert">Could not load this list.</p><Button variant="outline" className="mt-3" onClick={()=>void query.refetch()}>Retry</Button></div>:result?.visibility!=="visible"?<div className="space-y-2 p-8 text-center"><Lock className="mx-auto h-6 w-6 text-muted-foreground"/><p className="font-semibold">{result?.visibility==="hidden"?"This list is private":"This list is unavailable"}</p><p className="text-sm text-muted-foreground">{result?.visibility==="hidden"?"The profile owner has chosen to hide this list.":"You cannot view this list."}</p></div>:result.users.length===0?<p className="p-8 text-center text-muted-foreground">{page===0?"No accounts to show.":"No more accounts on this page."}</p>:result.users.map(person=><div key={person.id} className="flex items-start gap-3 border-b border-border p-3 last:border-0">
 <Link to="/$username" params={{username:person.username}} onClick={onClose} className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-muted">{person.avatar_url?<ResilientImage src={person.avatar_url} alt="" loading="lazy" className="h-full w-full object-cover"/>:<span className="flex h-full items-center justify-center font-semibold">{(person.display_name||person.username).charAt(0).toUpperCase()}</span>}</Link>
 <div className="min-w-0 flex-1"><Link to="/$username" params={{username:person.username}} onClick={onClose} className="block break-words font-semibold hover:underline">{person.display_name||person.username}{person.is_verified&&<CheckCircle2 className="ml-1 inline h-4 w-4 text-primary" aria-label="Verified"/>}</Link><p className="truncate text-sm text-muted-foreground">@{person.username}</p>{person.bio&&<p className="mt-1 line-clamp-2 break-words text-xs text-muted-foreground">{person.bio}</p>}</div>
 <FollowButton userId={person.id} initialFollowing={person.following}/>
 </div>)}
 </div>
 {!!user&&!query.isFetching&&!query.isError&&result?.visibility==="visible"&&(page>0||result.hasMore)&&<div className="flex items-center justify-between border-t border-border p-3"><Button variant="outline" disabled={page===0} onClick={()=>setPage(p=>p-1)}>Previous</Button><span className="text-xs text-muted-foreground">Page {page+1}</span><Button variant="outline" disabled={!result.hasMore||page>=10000} onClick={()=>setPage(p=>p+1)}>Next</Button></div>}
 </DialogContent></Dialog>;
}
