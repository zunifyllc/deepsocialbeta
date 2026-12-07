import {useState,useRef,useEffect} from "react";
import {Paperclip} from "lucide-react";
import {Button} from "@/components/ui/button";
import {toast} from "sonner";
export function PrivateAttachmentButton({conversationId,onSent}:{conversationId:string;onSent:()=>void}){
 const [enabled,setEnabled]=useState(false),[busy,setBusy]=useState(false),input=useRef<HTMLInputElement>(null),lock=useRef(false);
 useEffect(()=>{let alive=true;fetch("/api/private-dm-media?status=1",{cache:"no-store"}).then(r=>r.ok?r.json():null).then(r=>{if(alive)setEnabled(r?.enabled===true);}).catch(()=>{});return()=>{alive=false;};},[]);
 if(!enabled)return null;
 const upload=async(file:File)=>{
 if(lock.current)return;
 if(file.size>3*1024*1024||!["image/jpeg","image/png","image/webp","video/mp4","video/webm"].includes(file.type)){toast.error("Choose a JPEG, PNG, WebP, MP4 or WebM file up to 3 MB.");return;}
 lock.current=true;setBusy(true);
 try{const id=crypto.randomUUID(),url="/api/private-dm-media?"+new URLSearchParams({id,conversationId});const result=await fetch(url,{method:"POST",headers:{"Content-Type":file.type},body:file,cache:"no-store"});if(!result.ok)throw new Error("Upload failed");onSent();toast.success("Attachment sent.");}catch{toast.error("Attachment could not be sent. Check the chat before retrying.");}finally{lock.current=false;setBusy(false);}
 };
 return <div className="flex items-center gap-2 px-3 pt-2"><input ref={input} type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" hidden onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value="";if(file)void upload(file);}}/><Button type="button" size="sm" variant="outline" disabled={busy} onClick={()=>input.current?.click()}><Paperclip className="mr-1 h-4 w-4"/>{busy?"Sending…":"Photo / video"}</Button><span className="text-xs text-muted-foreground">Up to 3 MB</span></div>;
}
export function PrivateMessageAttachment({id,mime}:{id:string;mime:string}){
 const [failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0);
 const url="/api/private-dm-media?"+new URLSearchParams({id,attempt:String(attempt)});
 if(failed)return <Button variant="outline" size="sm" onClick={()=>{setFailed(false);setAttempt(a=>a+1);}}>Attachment unavailable · Retry</Button>;
 return mime.startsWith("image/")?<img key={attempt} src={url} alt="Private photo attachment" loading="lazy" className="mt-2 max-h-80 w-auto max-w-full rounded-md object-contain" onError={()=>setFailed(true)}/>:<video key={attempt} src={url} controls playsInline preload="metadata" className="mt-2 max-h-80 max-w-full rounded-md" onError={()=>setFailed(true)}/>;
}
export function ReportedAttachment({reportId,mime}:{reportId:string;mime:string}){
 const [opened,setOpened]=useState(false),[failed,setFailed]=useState(false);
 if(!opened)return <Button variant="outline" size="sm" onClick={()=>setOpened(true)}>View reported attachment</Button>;
 if(failed)return <Button variant="outline" size="sm" onClick={()=>{setFailed(false);setOpened(false);}}>Attachment unavailable · Retry</Button>;
 const src="/api/private-dm-media?"+new URLSearchParams({reportId});
 return mime.startsWith("image/")?<img src={src} alt="Reported image evidence" className="max-h-80 max-w-full rounded-md" onError={()=>setFailed(true)}/>:<video src={src} controls playsInline preload="metadata" className="max-h-80 max-w-full rounded-md" onError={()=>setFailed(true)}/>;
}
