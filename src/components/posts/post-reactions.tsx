import {useState} from "react";
import {SmilePlus} from "lucide-react";
import {useQuery,useMutation,useQueryClient} from "@tanstack/react-query";
import {useAuth} from "@/hooks/use-auth";
import {Popover,PopoverTrigger,PopoverContent} from "@/components/ui/popover";
import {Button} from "@/components/ui/button";
import {REACTIONS,type Reaction,type ReactionCounts} from "@/lib/reactions";
import {getReactionState,setReaction} from "@/lib/reactions.functions";
import {toast} from "sonner";
export function PostReactions({postId,counts}:{postId:string;counts:ReactionCounts}){
 const {user}=useAuth();
 return <ReactionControl key={postId+":"+(user?.id??"guest")} postId={postId} counts={counts} userId={user?.id}/>;
}
function ReactionControl({postId,counts,userId}:{postId:string;counts:ReactionCounts;userId:string|undefined}){
 const [open,setOpen]=useState(false),client=useQueryClient(),key=["post-reaction",userId,postId];
 const state=useQuery({queryKey:key,queryFn:()=>getReactionState({data:{postId}}),enabled:!!userId&&open,staleTime:0});
 const save=useMutation({mutationFn:(reaction:Reaction|null)=>setReaction({data:{postId,reaction}}),onSuccess:r=>{client.setQueryData(key,r);setOpen(false);void client.invalidateQueries({queryKey:["feed"]});void client.invalidateQueries({queryKey:["explore"]});void client.invalidateQueries({queryKey:["user-posts"]});},onError:()=>toast.error("Could not update reaction. Try again.")});
 const values=state.data?.counts??counts,selected=state.data?.selected;
 const total=REACTIONS.reduce((n,r)=>n+(values[r.id]??0),0);
 return <div className="mt-2 flex flex-wrap items-center gap-1.5">
 {REACTIONS.filter(r=>(values[r.id]??0)>0).map(r=><span key={r.id} title={r.label} className={`rounded-md border px-2 py-1 text-xs ${selected===r.id?"border-primary bg-primary/10":"border-border"}`} aria-label={r.label+": "+values[r.id]}>{r.emoji} {values[r.id]}</span>)}
 {userId&&<Popover open={open} onOpenChange={v=>{if(!save.isPending)setOpen(v);}}><PopoverTrigger asChild><Button type="button" variant="ghost" size="sm" className="h-8 gap-1 text-muted-foreground" aria-label="Choose post reaction"><SmilePlus className="h-4 w-4"/>React{total>0?" · "+total:""}</Button></PopoverTrigger><PopoverContent align="start" className="w-64 space-y-2 p-3"><p className="text-sm font-semibold">Choose a reaction</p>{state.isPending?<p className="text-xs">Loading…</p>:state.isError?<Button size="sm" onClick={()=>void state.refetch()}>Retry</Button>:<><div className="grid grid-cols-3 gap-1">{REACTIONS.map(r=><button key={r.id} type="button" disabled={save.isPending} aria-pressed={selected===r.id} onClick={()=>save.mutate(r.id)} className="rounded-md border border-border p-2 text-center hover:bg-accent disabled:opacity-50"><span className="block text-2xl">{r.emoji}</span><span className="text-xs">{r.label}</span></button>)}</div>{selected&&<Button type="button" variant="outline" size="sm" disabled={save.isPending} onClick={()=>save.mutate(null)}>Remove reaction</Button>}</>}</PopoverContent></Popover>}
 </div>;
}
