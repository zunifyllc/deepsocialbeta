import {useState} from "react";
import {useServerFn} from "@tanstack/react-start";
import {toast} from "sonner";
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from "@/components/ui/dialog";
import {Button} from "@/components/ui/button";
import {reportPost} from "@/lib/moderation.functions";
const reasons=[["spam","Spam or scam"],["harassment","Harassment"],["hate","Hateful content"],["violence","Violence or threats"],["sexual_content","Sexual content"],["other","Other"]] as const;
export function ReportPostDialog({postId,open,onOpenChange}:{postId:string;open:boolean;onOpenChange:(open:boolean)=>void}){
 const [reason,setReason]=useState<(typeof reasons)[number][0]>("spam");
 const [details,setDetails]=useState("");
 const [busy,setBusy]=useState(false);
 const submit=useServerFn(reportPost);
 return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent>
   <DialogHeader><DialogTitle>Report post</DialogTitle><DialogDescription>Tell our moderation team why this post should be reviewed.</DialogDescription></DialogHeader>
   <form className="space-y-4" onSubmit={async e=>{e.preventDefault();if(busy)return;setBusy(true);try{await submit({data:{postId,reason,details}});toast.success("Report received");setDetails("");onOpenChange(false);}catch{toast.error("Could not submit report. Please try again.");}finally{setBusy(false);}}}>
   <label className="block text-sm">Reason<select value={reason} onChange={e=>setReason(e.target.value as typeof reason)} className="mt-1 w-full rounded-md border border-border bg-background p-2">{reasons.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
   <label className="block text-sm">Additional details (optional)<textarea maxLength={500} value={details} onChange={e=>setDetails(e.target.value)} className="mt-1 w-full rounded-md border border-border bg-background p-2" rows={3}/></label>
   <Button type="submit" disabled={busy}>{busy?"Submitting…":"Submit report"}</Button>
   </form>
 </DialogContent></Dialog>;
}
