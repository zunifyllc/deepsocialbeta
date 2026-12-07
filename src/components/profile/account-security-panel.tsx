import {useEffect,useState,useCallback,useRef} from "react";
import {Monitor,ShieldCheck,KeyRound} from "lucide-react";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Label} from "@/components/ui/label";
import {Checkbox} from "@/components/ui/checkbox";
import {authClient} from "@/lib/auth-client";
import {useAuth} from "@/hooks/use-auth";
import {toast} from "sonner";

type DeviceSession={id:string;token:string;userAgent?:string|null;createdAt:string|Date;updatedAt:string|Date;expiresAt:string|Date};
function deviceName(agent:string|null|undefined){
 const a=agent??"";
 const os=/Android/i.test(a)?"Android":/iPhone|iPad|iPod/i.test(a)?"iOS":/Windows/i.test(a)?"Windows":/Macintosh|Mac OS/i.test(a)?"macOS":/Linux/i.test(a)?"Linux":"Unknown device";
 const browser=/Edg\//i.test(a)?"Edge":/Firefox\//i.test(a)?"Firefox":/Chrome\//i.test(a)?"Chrome":/Safari\//i.test(a)?"Safari":"Browser";
 return browser+" · "+os;
}
function dateLabel(value:Date|string){const d=new Date(value);return Number.isFinite(d.getTime())?d.toLocaleString():"Unknown";}
export function AccountSecurityPanel(){
 const {user}=useAuth();
 return user?<SecurityPanel key={user.id}/>:null;
}
function SecurityPanel(){
 const {data:session}=authClient.useSession();
 const currentId=session?.session?.id;
 const [current,setCurrent]=useState(""),[password,setPassword]=useState(""),[confirm,setConfirm]=useState(""),[revokeOthers,setRevokeOthers]=useState(true);
 const [sessions,setSessions]=useState<DeviceSession[]>([]),[loading,setLoading]=useState(true),[loadError,setLoadError]=useState(false),[busy,setBusy]=useState(false);
 const [action,setAction]=useState<{kind:"one";id:string}|{kind:"others"}|null>(null);
 const alive=useRef(false),lock=useRef(false);
 const refresh=useCallback(async()=>{
  setLoading(true);setLoadError(false);
  try{
   const result=await authClient.listSessions();
   if(result.error||!Array.isArray(result.data))throw new Error("Sessions unavailable");
   if(alive.current)setSessions(result.data.filter(s=>new Date(s.expiresAt).getTime()>Date.now()));
  }catch{if(alive.current){setSessions([]);setLoadError(true);}}finally{if(alive.current)setLoading(false);}
 },[]);
 useEffect(()=>{alive.current=true;void refresh();return()=>{alive.current=false;};},[refresh]);
 const change=async(e:React.FormEvent)=>{
  e.preventDefault();if(lock.current)return;
  if(password.length<12||password.length>128||password!==confirm||password===current){toast.error("Use a different password of 12–128 characters and confirm it.");return;}
  lock.current=true;setBusy(true);
  try{
   const result=await authClient.changePassword({currentPassword:current,newPassword:password,revokeOtherSessions:revokeOthers});
   if(result.error)throw new Error("Change failed");
   setCurrent("");setPassword("");setConfirm("");toast.success("Password changed.");await refresh();
  }catch{toast.error("Could not change password. Check your current password or use password recovery.");}
  finally{lock.current=false;setBusy(false);}
 };
 const revoke=async()=>{
  if(!action||lock.current||!currentId)return;
  lock.current=true;setBusy(true);
  try{
   const target=action.kind==="one"?sessions.find(s=>s.id===action.id&&s.id!==currentId):null;
   if(action.kind==="one"&&!target)throw new Error("Session unavailable");
   const result=target?await authClient.revokeSession({token:target.token}):await authClient.revokeOtherSessions();
   if(result.error)throw new Error("Revoke failed");
   toast.success("Session revocation requested.");setAction(null);await refresh();
  }catch{toast.error("Could not revoke session. Try again.");}finally{lock.current=false;setBusy(false);}
 };
 return <section id="security" className="scroll-mt-20 space-y-5 rounded-lg border border-border bg-card p-4">
 <h2 className="flex items-center gap-2 text-lg font-semibold"><ShieldCheck className="h-5 w-5 text-primary"/>Account security</h2>
 <form onSubmit={change} className="space-y-3">
 <h3 className="flex items-center gap-2 font-semibold"><KeyRound className="h-4 w-4"/>Change password</h3>
 <div className="space-y-1"><Label htmlFor="current-password">Current password</Label><Input id="current-password" type="password" autoComplete="current-password" required maxLength={128} disabled={busy} value={current} onChange={e=>setCurrent(e.target.value)}/></div>
 <div className="space-y-1"><Label htmlFor="new-password">New password</Label><Input id="new-password" type="password" autoComplete="new-password" required minLength={12} maxLength={128} disabled={busy} value={password} onChange={e=>setPassword(e.target.value)}/></div>
 <div className="space-y-1"><Label htmlFor="confirm-password">Confirm new password</Label><Input id="confirm-password" type="password" autoComplete="new-password" required minLength={12} maxLength={128} disabled={busy} value={confirm} onChange={e=>setConfirm(e.target.value)}/></div>
 <div className="flex items-center gap-2"><Checkbox id="revoke-other-sessions" checked={revokeOthers} disabled={busy} onCheckedChange={v=>setRevokeOthers(v===true)}/><Label htmlFor="revoke-other-sessions">Sign out other devices when changing password</Label></div>
 <Button type="submit" disabled={busy||!current||password.length<12||password!==confirm}>Change password</Button>
 <p className="text-xs text-muted-foreground">Use a unique password of at least 12 characters. Password recovery is available from sign in.</p>
 </form>
 <div className="space-y-3 border-t pt-4"><div className="flex items-center justify-between gap-2"><h3 className="flex items-center gap-2 font-semibold"><Monitor className="h-4 w-4"/>Active sessions</h3><Button variant="outline" size="sm" disabled={loading||busy} onClick={()=>void refresh()}>Refresh</Button></div>
 <p className="text-xs text-muted-foreground">Manage sessions issued by Neon Auth. Device names are estimates from browser information. Revocation may take effect when a cached session is revalidated.</p>
 {loading?<p role="status">Loading sessions…</p>:loadError?<p role="alert">Could not load sessions. Use Refresh to retry.</p>:sessions.length===0?<p>No active sessions returned.</p>:<div className="divide-y rounded-lg border border-border">{sessions.map(s=><div key={s.id} className="flex flex-wrap items-center gap-3 p-3"><div className="min-w-0 flex-1"><p className="font-medium">{deviceName(s.userAgent)} {s.id===currentId&&<span className="text-xs text-primary">· This device</span>}</p><p className="text-xs text-muted-foreground">Signed in: {dateLabel(s.createdAt)}</p><p className="text-xs text-muted-foreground">Session updated: {dateLabel(s.updatedAt)}</p></div>{currentId&&s.id!==currentId&&<Button size="sm" variant="outline" disabled={busy} onClick={()=>setAction({kind:"one",id:s.id})}>Sign out</Button>}</div>)}</div>}
 <Button variant="outline" disabled={busy||loading||loadError||!currentId||!sessions.some(s=>s.id!==currentId)} onClick={()=>setAction({kind:"others"})}>Sign out all other devices</Button>
 {action&&<div className="space-y-2 rounded-md border border-border p-3" role="alert"><p>Sign out {action.kind==="one"?"this session":"all other sessions"}? This device stays signed in.</p><div className="flex gap-2"><Button variant="outline" disabled={busy} onClick={()=>setAction(null)}>Cancel</Button><Button variant="destructive" disabled={busy} onClick={()=>void revoke()}>Confirm sign out</Button></div></div>}
 </div>
 <div className="space-y-1 border-t pt-4"><h3 className="font-semibold">Two-factor authentication</h3><p className="text-sm text-muted-foreground">Not available with the current managed authentication provider. Email verification is not two-factor authentication.</p></div>
 </section>;
}
