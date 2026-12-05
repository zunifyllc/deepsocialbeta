import {useState} from "react";
import {useQuery,useMutation,useQueryClient} from "@tanstack/react-query";
import {useServerFn} from "@tanstack/react-start";
import {Link} from "@tanstack/react-router";
import {toast} from "sonner";
import {Button} from "@/components/ui/button";
import {listPostReports,reviewPostReport} from "@/lib/moderation.functions";

export function ModerationPanel(){
 const [status,setStatus]=useState<"pending"|"reviewed"|"dismissed">("pending");
 const [page,setPage]=useState(0);
 const list=useServerFn(listPostReports), review=useServerFn(reviewPostReport), client=useQueryClient();
 const {data,isLoading,isError}=useQuery({queryKey:["admin-reports",status,page],queryFn:()=>list({data:{status,page}})});
 const mutate=useMutation({mutationFn:(data:{id:string;status:"reviewed"|"dismissed"})=>review({data}),onSuccess:()=>{toast.success("Report updated");void client.invalidateQueries({queryKey:["admin-reports"]});},onError:()=>toast.error("Could not update report")});
 return <section className="border-b border-border p-4" aria-label="Moderation reports">
 <h2 className="mb-3 text-lg font-bold">Content reports</h2>
 <div className="mb-3 flex flex-wrap gap-2">{(["pending","reviewed","dismissed"] as const).map(s=><Button key={s} variant={s===status?"default":"outline"} onClick={()=>{setStatus(s);setPage(0);}}>{s}</Button>)}</div>
 {isLoading?<p>Loading reports…</p>:isError?<p role="alert" className="text-destructive">Reports could not be loaded.</p>:!data?.length?<p className="text-muted-foreground">No reports in this queue.</p>:data.map(r=><article key={r.id} className="mb-3 rounded-xl border border-border p-3 space-y-2">
 <p className="font-semibold">{r.reason.replaceAll("_"," ")} · {new Date(r.created_at).toLocaleString()}</p>
 <p className="text-sm text-muted-foreground break-words">{r.details||"No additional details"}</p>
 <p className="text-sm break-words">{r.username?"@"+r.username+": ":""}{r.content??"Post no longer available"}</p>
 {r.post_id&&<Link to="/post/$postId" params={{postId:r.post_id}} className="text-sm text-primary underline">View post</Link>}
 {r.status==="pending"&&<div className="flex flex-wrap gap-2"><Button disabled={mutate.isPending} onClick={()=>mutate.mutate({id:r.id,status:"reviewed"})}>Mark reviewed</Button><Button variant="outline" disabled={mutate.isPending} onClick={()=>mutate.mutate({id:r.id,status:"dismissed"})}>Dismiss</Button></div>}
 </article>)}
 <nav className="mt-3 flex justify-between"><Button variant="outline" disabled={!page||isLoading} onClick={()=>setPage(p=>p-1)}>Previous</Button><span>Page {page+1}</span><Button variant="outline" disabled={isLoading||isError||(data?.length??0)<25} onClick={()=>setPage(p=>p+1)}>Next</Button></nav>
 </section>;
}
