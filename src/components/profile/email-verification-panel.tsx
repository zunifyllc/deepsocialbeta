import {useState} from "react";
import {useAuth} from "@/hooks/use-auth";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {toast} from "sonner";

async function otpRequest(path:string,body:Record<string,string>){
 const response=await fetch("/api/auth/email-otp/"+path,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
 if(!response.ok)throw new Error("Verification request failed. Please try again later.");
}
export function EmailVerificationPanel(){
 const {user}=useAuth();
 const [code,setCode]=useState(""),[sent,setSent]=useState(false),[busy,setBusy]=useState(false);
 if(!user)return null;
 if(user.emailVerified===true)return <section className="rounded-xl border border-border p-4"><h2 className="font-bold">Email verified</h2><p className="text-sm text-muted-foreground">{user.email}</p></section>;
 const send=async()=>{setBusy(true);try{await otpRequest("send-verification-otp",{email:user.email,type:"email-verification"});setSent(true);toast.success("Check your email for the verification code.");}catch{toast.error("Could not send a verification code.");}finally{setBusy(false);}};
 const verify=async()=>{setBusy(true);try{await otpRequest("verify-email",{email:user.email,otp:code.trim()});toast.success("Email verification submitted. Refreshing your session.");window.location.reload();}catch{toast.error("Invalid or expired code. Request another code.");}finally{setBusy(false);}};
 return <section className="space-y-3 rounded-xl border border-border p-4"><h2 className="font-bold">Verify your email</h2><p className="text-sm text-muted-foreground">Confirm ownership of {user.email}. Administrator activation requires verified email.</p><Button variant="outline" disabled={busy} onClick={()=>void send()}>{sent?"Resend code":"Send verification code"}</Button>{sent&&<div className="space-y-2"><label className="text-sm">Verification code<Input value={code} onChange={e=>setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={12}/></label><Button disabled={busy||code.trim().length<4} onClick={()=>void verify()}>Verify email</Button></div>}</section>;
}
