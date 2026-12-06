import {useState} from "react";
import {useQuery,useMutation,useQueryClient} from "@tanstack/react-query";
import {useServerFn} from "@tanstack/react-start";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from "@/components/ui/dialog";
import {getMyDeletionRequest,requestAccountDeletion,cancelMyDeletionRequest} from "@/lib/account-deletion.functions";
import {useAuth} from "@/hooks/use-auth";
import {toast} from "sonner";

export function AccountDeletionPanel(){
 const {user}=useAuth(),client=useQueryClient();
 const key=["account-deletion",user?.id];
 const [open,setOpen]=useState(false),[confirmation,setConfirmation]=useState("");
 const get=useServerFn(getMyDeletionRequest),request=useServerFn(requestAccountDeletion),cancel=useServerFn(cancelMyDeletionRequest);
 const state=useQuery({queryKey:key,queryFn:()=>get({}),enabled:!!user});
 const create=useMutation({mutationFn:()=>request({data:{confirmation:"DELETE MY ACCOUNT"}}),onSuccess:()=>{setOpen(false);setConfirmation("");void client.invalidateQueries({queryKey:key});toast.success("Deletion request submitted.");},onError:()=>toast.error("Could not submit request.")});
 const withdraw=useMutation({mutationFn:()=>cancel({}),onSuccess:()=>{void client.invalidateQueries({queryKey:key});toast.success("Deletion request cancelled.");},onError:()=>toast.error("Could not cancel request.")});
 const active=state.data?.status==="pending"||state.data?.status==="in_review"||state.data?.status==="processing";
 return <section className="space-y-3 rounded-xl border border-destructive/40 p-4"><h2 className="font-bold text-destructive">Account deletion</h2>
 <p className="text-sm text-muted-foreground">Request permanent deletion of your account and associated data. Submitting a request does not immediately delete anything. Our team must verify and process it. You may cancel while it is pending or in review.</p>
 {state.isLoading?<p>Checking status…</p>:state.isError?<p role="alert">Status unavailable. <button className="underline" onClick={()=>void state.refetch()}>Retry</button></p>:active?<><p role="status">Status: {state.data?.status==="processing"?"Processing":state.data?.status==="in_review"?"In review":"Pending"}</p><Button variant="outline" disabled={withdraw.isPending||state.data?.status==="processing"} onClick={()=>withdraw.mutate()}>Cancel request</Button></>:<Button variant="destructive" onClick={()=>{setConfirmation("");setOpen(true);}}>Request account deletion</Button>}
 <Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>Request permanent deletion?</DialogTitle><DialogDescription>Only submit this for your own account. Your account remains active until the request is processed.</DialogDescription></DialogHeader><label className="text-sm">Type DELETE MY ACCOUNT<Input value={confirmation} onChange={e=>setConfirmation(e.target.value)} autoComplete="off"/></label><Button variant="destructive" disabled={confirmation!=="DELETE MY ACCOUNT"||create.isPending} onClick={()=>create.mutate()}>Submit deletion request</Button></DialogContent></Dialog>
 </section>;
}
