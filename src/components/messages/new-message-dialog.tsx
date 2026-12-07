import {ResilientImage} from "@/components/ui/resilient-image";
import {useEffect,useState} from "react";
import {useNavigate} from "@tanstack/react-router";
import {useQuery} from "@tanstack/react-query";
import {useServerFn} from "@tanstack/react-start";
import {Search} from "lucide-react";
import {toast} from "sonner";
import {useAuth} from "@/hooks/use-auth";
import {searchMessagePeople,startConversation} from "@/lib/messages.functions";
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from "@/components/ui/dialog";
import {Input} from "@/components/ui/input";
export function NewMessageDialog({onClose}:{onClose:()=>void}){
 const {user}=useAuth(),navigate=useNavigate(),search=useServerFn(searchMessagePeople),start=useServerFn(startConversation);
 const [term,setTerm]=useState(""),[debounced,setDebounced]=useState(""),[busy,setBusy]=useState(false);
 useEffect(()=>{const timer=setTimeout(()=>setDebounced(term),250);return()=>clearTimeout(timer);},[term]);
 const results=useQuery({queryKey:["message-people",user?.id,debounced],queryFn:()=>search({data:{query:debounced}}),enabled:!!user,staleTime:0,gcTime:0});
 const select=async(id:string)=>{if(busy)return;setBusy(true);try{const {conversationId}=await start({data:{userId:id}});onClose();await navigate({to:"/messages/$conversationId",params:{conversationId}});}catch{toast.error("Could not open conversation.");}finally{setBusy(false);}};
 return <Dialog open onOpenChange={open=>{if(!open&&!busy)onClose();}}><DialogContent className="flex max-h-[85dvh] w-[calc(100%-1.5rem)] flex-col rounded-lg p-4">
 <DialogHeader><DialogTitle>New message</DialogTitle><DialogDescription>Search by name or @username. Friends can chat directly; others receive a request.</DialogDescription></DialogHeader>
 <div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground"/><Input autoFocus value={term} onChange={e=>setTerm(e.target.value)} maxLength={100} placeholder="Search people" className="pl-9" aria-label="Search people"/></div>
 <div className="min-h-0 flex-1 overflow-y-auto"><p className="px-2 py-2 text-xs font-medium text-muted-foreground">{term.trim()?"Search results":"People you follow"}</p>
 {results.isLoading||term!==debounced?<p className="p-4 text-center">Searching…</p>:results.isError?<p role="alert" className="p-4">Search unavailable. <button className="underline" onClick={()=>void results.refetch()}>Retry</button></p>:!results.data?.length?<p className="p-4 text-center text-muted-foreground">No matching people. Try a name or username.</p>:results.data.map(p=><button key={p.id} type="button" disabled={busy} onClick={()=>void select(p.id)} className="flex w-full items-center gap-3 rounded-lg p-3 text-left hover:bg-accent disabled:opacity-60">
 <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted">{p.avatar_url?<ResilientImage src={p.avatar_url} alt="" className="h-full w-full object-cover"/>:(p.display_name||p.username).charAt(0).toUpperCase()}</div>
 <div className="min-w-0 flex-1"><p className="truncate font-semibold">{p.display_name||p.username}</p><p className="truncate text-sm text-muted-foreground">@{p.username}</p></div><span className="shrink-0 text-xs text-muted-foreground">{p.mutual?"Friend":"Request"}</span></button>)}</div>
 </DialogContent></Dialog>;
}
