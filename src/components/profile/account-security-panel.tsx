import {useEffect,useRef,useState} from "react";
import {authClient} from "@/lib/auth-client";
import {useAuth} from "@/hooks/use-auth";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Label} from "@/components/ui/label";
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from "@/components/ui/dialog";
import {ShieldCheck,MonitorSmartphone} from "lucide-react";

type SessionRow={id:string;token:string;userId:string;userAgent?:string|null;createdAt:Date|string;updatedAt:Date|string;expiresAt:Date|string};
function formatDate(value:Date|string){const d=new Date(value);return Number.isFinite(d.getTime())?d.toLocaleString():"Unavailable";}
function deviceLabel(agent:string|null|undefined){if(!agent)return "Unknown device";const os=/iPhone|iPad/i.test(agent)?"iOS":/Android/i.test(agent)?"Android":/Windows/i.test(agent)?"Windows":/Macintosh/i.test(agent)?"macOS":/Linux/i.test(agent)?"Linux":"Other";const browser=/Edg\//i.test(agent)?"Edge":/Firefox\//i.test(agent)?"Firefox":/Chrome\//i.test(agent)?"Chrome":/Safari\//i.test(agent)?"Safari":"Browser";return browser+" · "+os;}
export function AccountSecurityPanel(){
 const {user}=useAuth();
 if(!user)return null;
 return <SecurityForm key={user.id} userId={user.id} verified={user.emailVerified===true}/>;
}
function SecurityForm({userId,verified}:{userId:string;verified:boolean}){
 const [current,setCurrent]=useState(""),[next,setNext]=useState(""),[confirm,setConfirm]=useState("");
 const [changing,setChanging]=useState(false),[passwordStatus,setPasswordStatus]=useState<{ok:boolean;text:string}|null>(null);
 const [sessions,setSessions]=useState<SessionRow[]>([]),[currentId,setCurrentId]=useState<string|null>(null),[loading,setLoading]=useState(false),[loaded,setLoaded]=useState(false),[sessionStatus,setSessionStatus]=useState("");
 const [target,setTarget]=useState<{id:string;label:string}|null>(null),[revoking,setRevoking]=useState(false);
 const mounted=useRef(true),sessionLock=useRef(false),passwordLock=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 const load=async()=>{if(sessionLock.current)return;sessionLock.current=true;setLoading(true);setSessionStatus("");try{
  const active=await authClient.getSession({query:{disableCookieCache:true}});
  if(active.error||!active.data?.session||active.data.user?.id!==userId)throw new Error("Session unavailable");
  const sessionId=active.data.session.id;
  const result=await authClient.listSessions();
  if(result.error||!Array.isArray(result.data))throw new Error("Could not load sessions");
  if(!mounted.current)return;
  const own=result.data.filter(s=>s.userId===userId&&new Date(s.expiresAt).getTime()>Date.now()) as SessionRow[];
  if(!own.some(s=>s.id===sessionId))throw new Error("Current device could not be identified");
  setSessions(own);setCurrentId(sessionId);setLoaded(true);
 }catch{if(mounted.current){setSessions([]);setCurrentId(null);setLoaded(false);setSessionStatus("Could not load active sessions. Sign in again if this persists.");}}finally{sessionLock.current=false;if(mounted.current)setLoading(false);}};
 const change=async(e:React.FormEvent)=>{e.preventDefault();if(passwordLock.current)return;setPasswordStatus(null);
 if(next.length<12||next.length>128||next!==confirm||next===current){setPasswordStatus({ok:false,text:"Use a different password of 12–128 characters and enter matching confirmation."});return;}
 passwordLock.current=true;setChanging(true);try{
 const active=await authClient.getSession({query:{disableCookieCache:true}});
 if(active.error||active.data?.user?.id!==userId)throw new Error("Session unavailable");
 const result=await authClient.changePassword({currentPassword:current,newPassword:next,revokeOtherSessions:true});
 if(result.error||!result.data)throw new Error("Password change failed");
 if(mounted.current){setCurrent("");setNext("");setConfirm("");setPasswordStatus({ok:true,text:"Password updated. Other sessions were requested to sign out."});setSessions([]);setLoaded(false);setCurrentId(null);}
 }catch{if(mounted.current)setPasswordStatus({ok:false,text:"Password could not be changed. Check your current password and try again."});}finally{passwordLock.current=false;if(mounted.current)setChanging(false);}};
 const revoke=async()=>{if(!target||revoking||!currentId)return;setRevoking(true);setSessionStatus("");try{
 const active=await authClient.getSession({query:{disableCookieCache:true}});
 if(active.error||active.data?.user?.id!==userId||active.data.session?.id!==currentId)throw new Error("Session changed");
 if(target.id==="all"){const r=await authClient.revokeOtherSessions();if(r.error||!r.data)throw new Error("Revoke failed");}
 else{const row=sessions.find(s=>s.id===target.id&&s.id!==currentId&&s.userId===userId);if(!row)throw new Error("Session unavailable");const r=await authClient.revokeSession({token:row.token});if(r.error||!r.data)throw new Error("Revoke failed");}
 if(mounted.current){setTarget(null);setSessions([]);setCurrentId(null);setLoaded(false);setSessionStatus("Sign-out request accepted. Refresh the list to verify remaining sessions.");}
 }catch{if(mounted.current){setTarget(null);setSessionStatus("Could not revoke the session. Refresh and try again.");}}finally{if(mounted.current)setRevoking(false);}};
 return <section id="account-security" aria-label="Account security" className="space-y-4 rounded-lg border border-border bg-card p-4">
 <div className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-primary"/><h2 className="text-lg font-semibold">Account security</h2></div>
 <p className="text-sm text-muted-foreground">Email verification: {verified?"Verified":"Not verified — verify your email above."}</p>
 <form onSubmit={change} className="space-y-3"><h3 className="font-semibold">Change password</h3>
 <div className="space-y-1"><Label htmlFor="current-password">Current password</Label><Input id="current-password" type="password" autoComplete="current-password" required maxLength={128} value={current} onChange={e=>setCurrent(e.target.value)} disabled={changing}/></div>
 <div className="space-y-1"><Label htmlFor="new-password">New password</Label><Input id="new-password" type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={next} onChange={e=>setNext(e.target.value)} disabled={changing}/></div>
 <div className="space-y-1"><Label htmlFor="confirm-password">Confirm new password</Label><Input id="confirm-password" type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={confirm} onChange={e=>setConfirm(e.target.value)} disabled={changing}/></div>
 <p className="text-xs text-muted-foreground">Use a unique password of at least 12 characters. Changing it signs out your other sessions.</p>
 {passwordStatus&&<p role="status" className={passwordStatus.ok?"text-sm text-foreground":"text-sm text-destructive"}>{passwordStatus.text}</p>}
 <Button type="submit" disabled={changing||revoking||loading}>{changing?"Updating…":"Change password"}</Button></form>
 <div className="space-y-3 border-t border-border pt-4"><h3 className="flex items-center gap-2 font-semibold"><MonitorSmartphone className="h-4 w-4"/>Active sessions</h3>
 <p className="text-sm text-muted-foreground">Review devices signed in to your account. Device labels are estimated from the browser. Session credentials are never displayed.</p>
 <Button type="button" variant="outline" disabled={loading||revoking||changing} onClick={()=>void load()}>{loading?"Loading…":loaded?"Refresh sessions":"View active sessions"}</Button>
 {sessionStatus&&<p role="status" className="text-sm text-muted-foreground">{sessionStatus}</p>}
 {loaded&&<div className="divide-y divide-border rounded-md border border-border">{sessions.map(s=><div key={s.id} className="flex flex-wrap items-center justify-between gap-2 p-3"><div className="min-w-0"><p className="font-medium">{deviceLabel(s.userAgent)}{s.id===currentId?" (This device)":""}</p><p className="text-xs text-muted-foreground">Signed in: {formatDate(s.createdAt)}</p><p className="text-xs text-muted-foreground">Expires: {formatDate(s.expiresAt)}</p></div>{s.id!==currentId&&<Button type="button" size="sm" variant="outline" disabled={loading||revoking||changing} onClick={()=>setTarget({id:s.id,label:deviceLabel(s.userAgent)})}>Sign out</Button>}</div>)}</div>}
 {loaded&&sessions.some(s=>s.id!==currentId)&&<Button type="button" variant="outline" disabled={loading||revoking||changing} onClick={()=>setTarget({id:"all",label:"all other devices"})}>Sign out all other devices</Button>}
 </div>
 <div className="border-t border-border pt-4"><h3 className="font-semibold">Two-factor authentication</h3><p className="mt-1 text-sm text-muted-foreground">Not available with the current managed authentication provider. Email verification is not two-factor authentication.</p></div>
 {target&&<Dialog open onOpenChange={open=>{if(!open&&!revoking)setTarget(null);}}><DialogContent className="w-[calc(100%-1.5rem)] rounded-lg"><DialogHeader><DialogTitle>Sign out {target.label}?</DialogTitle><DialogDescription>Your current device will stay signed in. Other selected sessions will need to sign in again.</DialogDescription></DialogHeader><div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={revoking} onClick={()=>setTarget(null)}>Cancel</Button><Button type="button" disabled={revoking} onClick={()=>void revoke()}>{revoking?"Signing out…":"Confirm sign out"}</Button></div></DialogContent></Dialog>}
 </section>;
}
