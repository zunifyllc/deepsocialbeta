import {useState} from "react";
import {Link} from "@tanstack/react-router";
import {useQuery,useMutation,useQueryClient} from "@tanstack/react-query";
import {useAuth} from "@/hooks/use-auth";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {createSupportTicket,listSupportTickets,readSupportTicket,replySupportTicket,closeSupportTicket} from "@/lib/support.functions";
import {toast} from "sonner";
const statuses=["all","open","answered","closed"] as const;
const categories=["account","technical","privacy","other"] as const;
export function SupportTickets({admin=false}:{admin?:boolean}){
 const {user,isLoading}=useAuth();
 if(isLoading)return <p className="p-4">Loading support…</p>;
 if(!user)return <div className="p-4"><Link to="/auth" className="text-primary underline">Sign in to submit a private support ticket.</Link></div>;
 return <TicketPanel key={user.id+":"+admin} userId={user.id} admin={admin}/>;
}
function TicketPanel({userId,admin}:{userId:string;admin:boolean}){
 const [filter,setFilter]=useState<typeof statuses[number]>(admin?"open":"all"),[page,setPage]=useState(0),[selected,setSelected]=useState<string|null>(null),[creating,setCreating]=useState(false),client=useQueryClient();
 const rows=useQuery({queryKey:["support-tickets",userId,admin,filter,page],queryFn:()=>listSupportTickets({data:{admin,status:filter,page}}),refetchInterval:30000});
 const refresh=()=>{void client.invalidateQueries({queryKey:["support-tickets",userId]});void client.invalidateQueries({queryKey:["support-ticket",userId]});};
 return <section id="support-tickets" className="scroll-mt-20 space-y-4 border-b border-border p-4"><div className="flex items-center justify-between gap-3"><h2 className="text-lg font-bold">{admin?"Support ticket inbox":"Your support tickets"}</h2>{!admin&&<Button onClick={()=>setCreating(v=>!v)}>{creating?"Cancel":"New ticket"}</Button>}</div><p className="text-sm text-muted-foreground">Private support conversations. Never include passwords, OTPs, payment credentials or recovery codes.</p>
 {creating&&!admin&&<NewTicket onDone={id=>{setCreating(false);setFilter("all");setPage(0);setSelected(id);refresh();}}/>}
 <div className="flex flex-wrap gap-2">{statuses.map(s=><Button key={s} size="sm" variant={s===filter?"default":"outline"} onClick={()=>{setFilter(s);setPage(0);setSelected(null);}}>{s}</Button>)}</div>
 {rows.isPending?<p>Loading tickets…</p>:rows.isError?<p role="alert">Tickets could not load. <button className="underline" onClick={()=>void rows.refetch()}>Retry</button></p>:!rows.data?.items.length?<p className="text-sm text-muted-foreground">No tickets in this view.</p>:rows.data.items.map(t=><button key={t.id} type="button" aria-pressed={selected===t.id} onClick={()=>setSelected(t.id)} className="block w-full rounded-md border p-3 text-left hover:bg-accent"><span className="block break-words font-medium">{t.subject}</span><span className="text-xs text-muted-foreground">{t.status} · {t.category}{admin&&t.owner_username?" · @"+t.owner_username:""} · {new Date(t.updated_at).toLocaleString()}</span></button>)}
 <div className="flex justify-between"><Button size="sm" variant="outline" disabled={!page||rows.isFetching} onClick={()=>{setPage(p=>p-1);setSelected(null);}}>Previous</Button><Button size="sm" variant="outline" disabled={!rows.data?.more||rows.isFetching} onClick={()=>{setPage(p=>p+1);setSelected(null);}}>Next</Button></div>
 {selected&&<TicketDetail key={selected} id={selected} userId={userId} admin={admin} onChange={refresh} onClose={()=>setSelected(null)}/>}
 </section>;
}
function NewTicket({onDone}:{onDone:(id:string)=>void}){
 const [subject,setSubject]=useState(""),[category,setCategory]=useState<typeof categories[number]>("technical"),[body,setBody]=useState("");
 const create=useMutation({mutationFn:()=>createSupportTicket({data:{subject,category,body}}),onSuccess:r=>{toast.success("Ticket submitted");onDone(r.id);},onError:()=>toast.error("Could not submit. Check the ticket limit and try again.")});
 return <form className="space-y-3 rounded-lg border p-3" onSubmit={e=>{e.preventDefault();create.mutate();}}><label htmlFor="support-subject">Subject</label><Input id="support-subject" value={subject} onChange={e=>setSubject(e.target.value)} minLength={3} maxLength={120} required/><label htmlFor="support-category">Category</label><select id="support-category" className="block w-full rounded-md border bg-background p-2" value={category} onChange={e=>setCategory(e.target.value as typeof category)}>{categories.map(c=><option key={c}>{c}</option>)}</select><label htmlFor="support-body">Describe the issue</label><textarea id="support-body" className="block w-full rounded-md border bg-background p-2" rows={5} value={body} onChange={e=>setBody(e.target.value)} maxLength={2000} required/><Button type="submit" disabled={create.isPending||!body.trim()||subject.trim().length<3}>Submit ticket</Button></form>;
}
function TicketDetail({id,userId,admin,onChange,onClose}:{id:string;userId:string;admin:boolean;onChange:()=>void;onClose:()=>void}){
 const [body,setBody]=useState(""),[confirm,setConfirm]=useState(false);
 const t=useQuery({queryKey:["support-ticket",userId,admin,id],queryFn:()=>readSupportTicket({data:{id,admin}}),refetchInterval:15000});
 const reply=useMutation({mutationFn:()=>replySupportTicket({data:{id,admin,body}}),onSuccess:()=>{setBody("");onChange();toast.success("Reply sent");},onError:()=>toast.error("Reply failed. Ticket may be closed or at its limit.")});
 const close=useMutation({mutationFn:()=>closeSupportTicket({data:{id,admin}}),onSuccess:()=>{setConfirm(false);onChange();toast.success("Ticket closed");},onError:()=>toast.error("Could not close ticket")});
 return <article className="space-y-3 rounded-lg border p-3"><div className="flex justify-end"><Button size="sm" variant="ghost" onClick={onClose}>Hide details</Button></div>{t.isPending?<p>Loading conversation…</p>:t.isError||!t.data?<p role="alert">Ticket unavailable.</p>:<><h3 className="break-words font-bold">{t.data.subject}</h3><p className="text-sm text-muted-foreground">{t.data.status}</p><div className="max-h-[50dvh] space-y-2 overflow-y-auto">{t.data.messages.map(m=><div key={m.id} className="rounded-md bg-muted p-3"><p className="text-xs font-semibold">{m.sender_role==="support"?"Support":"Customer"} · {new Date(m.created_at).toLocaleString()}</p><p className="mt-1 whitespace-pre-wrap break-words">{m.body}</p></div>)}</div>{t.data.status!=="closed"&&<><form className="space-y-2" onSubmit={e=>{e.preventDefault();reply.mutate();}}><label htmlFor="ticket-reply">Reply</label><textarea id="ticket-reply" className="block w-full rounded-md border bg-background p-2" value={body} onChange={e=>setBody(e.target.value)} maxLength={2000} rows={3} required/><Button type="submit" disabled={!body.trim()||reply.isPending||close.isPending}>Send reply</Button></form>{confirm?<div className="flex flex-wrap gap-2"><p className="w-full text-sm">Close this ticket? You can create a new one if needed.</p><Button variant="outline" onClick={()=>setConfirm(false)}>Cancel</Button><Button variant="destructive" disabled={close.isPending||reply.isPending} onClick={()=>close.mutate()}>Confirm close</Button></div>:<Button variant="outline" disabled={reply.isPending} onClick={()=>setConfirm(true)}>Close ticket</Button>}</>}</>}</article>;
}
