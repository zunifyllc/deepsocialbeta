import {useState} from "react";
import {Button} from "@/components/ui/button";
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from "@/components/ui/dialog";
import {reportProfile} from "@/lib/profile-report.functions";
import {toast} from "sonner";
const reasons=["spam","harassment","impersonation","hate","violence","sexual_content","other"] as const;
export function ReportProfileDialog({userId,username,open,onOpenChange}:{userId:string;username:string;open:boolean;onOpenChange:(open:boolean)=>void}){
 const [reason,setReason]=useState<typeof reasons[number]>("spam"),[details,setDetails]=useState(""),[busy,setBusy]=useState(false);
 const submit=async()=>{if(busy)return;setBusy(true);try{await reportProfile({data:{userId,reason,details}});toast.success("Profile report submitted.");onOpenChange(false);setDetails("");}catch{toast.error("Could not submit report. This profile may already have been reported.");}finally{setBusy(false);}};
 return <Dialog open={open} onOpenChange={v=>{if(!busy)onOpenChange(v);}}><DialogContent className="w-[calc(100%-1.5rem)] rounded-lg"><DialogHeader><DialogTitle>Report @{username}</DialogTitle><DialogDescription>Tell moderators why you are reporting this profile. Your report is not shared with the reported account.</DialogDescription></DialogHeader><label htmlFor="profile-report-reason">Reason</label><select id="profile-report-reason" className="rounded-md border bg-background p-2" value={reason} onChange={e=>setReason(e.target.value as typeof reasons[number])}>{reasons.map(r=><option key={r} value={r}>{r.replaceAll("_"," ")}</option>)}</select><textarea aria-label="Report details" maxLength={500} value={details} onChange={e=>setDetails(e.target.value)} className="rounded-md border bg-background p-2" placeholder="Additional details (optional)"/><div className="flex justify-end gap-2"><Button variant="outline" disabled={busy} onClick={()=>onOpenChange(false)}>Cancel</Button><Button disabled={busy} onClick={()=>void submit()}>{busy?"Submitting…":"Submit report"}</Button></div></DialogContent></Dialog>;
}
