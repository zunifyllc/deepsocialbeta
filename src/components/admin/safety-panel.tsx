import {useState} from "react";
import {useQuery,useMutation,useQueryClient} from "@tanstack/react-query";
import {useServerFn} from "@tanstack/react-start";
import {toast} from "sonner";
import {Button} from "@/components/ui/button";
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from "@/components/ui/dialog";
import {setSocialSuspension,listModerationAudit} from "@/lib/safety.functions";

export function SuspensionControl({userId,username,active,isAdmin}:{userId:string;username:string;active:boolean;isAdmin:boolean}){
 const [open,setOpen]=useState(false),[reason,setReason]=useState("");
 const call=useServerFn(setSocialSuspension),client=useQueryClient();
 const mutation=useMutation({mutationFn:()=>call({data:{userId,active:!active,reason}}),onSuccess:()=>{toast.success(active?"Social activity restored":"Social activity suspended");setOpen(false);setReason("");void client.invalidateQueries({queryKey:["admin-users"]});void client.invalidateQueries({queryKey:["admin-audit"]});},onError:()=>toast.error("Could not update suspension.")});
 if(isAdmin)return null;
 return <><Button size="sm" variant="outline" onClick={()=>setOpen(true)}>{active?"Restore":"Suspend"}</Button>
 <Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>{active?"Restore":"Suspend"} @{username}</DialogTitle><DialogDescription>{active?"Allow this user to resume social activity.":"Restrict posting, messaging, follows, likes, reposts and poll actions. Sign-in, reading and reporting remain available."}</DialogDescription></DialogHeader>
 <form className="space-y-3" onSubmit={e=>{e.preventDefault();mutation.mutate();}}><label className="block text-sm">Reason<textarea required maxLength={500} value={reason} onChange={e=>setReason(e.target.value)} className="mt-1 w-full rounded-md border border-border bg-background p-2" rows={3}/></label>
 <Button type="submit" disabled={!reason.trim()||mutation.isPending}>{mutation.isPending?"Saving…":"Confirm"}</Button></form></DialogContent></Dialog></>;
}
export function ModerationAudit(){
 const [page,setPage]=useState(0),call=useServerFn(listModerationAudit);
 const {data,isLoading,isError}=useQuery({queryKey:["admin-audit",page],queryFn:()=>call({data:{page}})});
 return <section aria-label="Moderation audit log" className="border-b border-border p-4"><h2 className="mb-3 text-lg font-bold">Moderation audit log</h2>
 {isLoading?<p>Loading…</p>:isError?<p role="alert">Could not load audit history.</p>:!data?.length?<p className="text-muted-foreground">No audit entries.</p>:data.map(r=><article key={r.id} className="mb-2 rounded-md border border-border p-3 text-sm break-words"><p className="font-semibold">{r.action.replaceAll("_"," ")}</p><p>{r.actor?"@"+r.actor:"Former admin"} · {new Date(r.created_at).toLocaleString()}</p><p className="text-muted-foreground">Target: {r.target_id}</p>{r.reason&&<p>{r.reason}</p>}</article>)}
 <nav className="flex items-center justify-between"><Button variant="outline" disabled={!page||isLoading} onClick={()=>setPage(p=>p-1)}>Previous</Button><span>Page {page+1}</span><Button variant="outline" disabled={isLoading||isError||(data?.length??0)<25} onClick={()=>setPage(p=>p+1)}>Next</Button></nav></section>;
}
