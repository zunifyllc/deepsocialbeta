import {useState} from "react";
import {useQuery,useMutation,useQueryClient} from "@tanstack/react-query";
import {useServerFn} from "@tanstack/react-start";
import {Button} from "@/components/ui/button";
import {listDeletionRequests,reviewDeletionRequest} from "@/lib/account-deletion.functions";
import {toast} from "sonner";

export function AccountDeletionQueue(){
 const [page,setPage]=useState(0),client=useQueryClient(),list=useServerFn(listDeletionRequests),review=useServerFn(reviewDeletionRequest);
 const state=useQuery({queryKey:["admin-deletion-requests",page],queryFn:()=>list({data:{page}})});
 const mutation=useMutation({mutationFn:(userId:string)=>review({data:{userId}}),onSuccess:()=>{void client.invalidateQueries({queryKey:["admin-deletion-requests"]});toast.success("Request marked in review.");},onError:()=>toast.error("Could not update request.")});
 return <section className="border-b border-border p-4"><h2 className="text-lg font-bold">Account deletion requests</h2><p className="mb-3 text-sm text-muted-foreground">Review identity and data retention requirements before any permanent action. This queue does not delete accounts.</p>
 {state.isLoading?<p>Loading…</p>:state.isError?<p role="alert">Could not load requests. <button className="underline" onClick={()=>void state.refetch()}>Retry</button></p>:!state.data?.length?<p>No active requests.</p>:state.data.slice(0,25).map(r=><article key={r.user_id} className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"><div><p className="font-bold">@{r.username}</p><p className="text-xs text-muted-foreground">{r.status.replace("_"," ")} · {new Date(r.requested_at).toLocaleString()}</p></div>{r.status==="pending"&&<Button variant="outline" disabled={mutation.isPending} onClick={()=>mutation.mutate(r.user_id)}>Start review</Button>}</article>)}
 <div className="mt-3 flex justify-between"><Button variant="outline" disabled={!page||state.isLoading} onClick={()=>setPage(p=>p-1)}>Previous</Button><Button variant="outline" disabled={(state.data?.length??0)<=25||state.isLoading} onClick={()=>setPage(p=>p+1)}>Next</Button></div></section>;
}
