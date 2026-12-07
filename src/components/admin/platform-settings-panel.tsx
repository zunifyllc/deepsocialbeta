import {useState} from "react";
import {useQuery,useMutation,useQueryClient} from "@tanstack/react-query";
import {useAuth} from "@/hooks/use-auth";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Switch} from "@/components/ui/switch";
import {getAdminPlatformSettings,savePlatformSettings,changeMaintenance,listPlatformAudit} from "@/lib/platform-settings.functions";
import type {PlatformSettings} from "@/lib/platform-settings.types";
import {toast} from "sonner";
export function PlatformSettingsPanel(){
 const {user}=useAuth(),client=useQueryClient(),key=["platform-admin-settings",user?.id];
 const r=useQuery({queryKey:key,queryFn:()=>getAdminPlatformSettings(),enabled:!!user});
 const refresh=(s:PlatformSettings)=>{client.setQueryData(key,s);void client.invalidateQueries({queryKey:["platform-public-settings"]});void client.invalidateQueries({queryKey:["platform-audit"]});toast.success("Settings updated");};
 if(r.isPending)return <p className="p-4">Loading platform settings…</p>;
 if(!r.data||r.isError)return <section className="p-4"><p>Platform settings unavailable.</p><Button onClick={()=>void r.refetch()}>Retry</Button></section>;
 return <><SettingsForm key={r.data.revision} initial={r.data} onSave={refresh} onReload={()=>void r.refetch()}/><AuditPanel/></>;
}
function SettingsForm({initial,onSave,onReload}:{initial:PlatformSettings;onSave:(s:PlatformSettings)=>void;onReload:()=>void}){
 const [s,setS]=useState(initial),[confirm,setConfirm]=useState(false),[minutes,setMinutes]=useState<15|30|60|120>(30);
 const save=useMutation({mutationFn:()=>savePlatformSettings({data:{revision:initial.revision,settings:{display_name:s.display_name,announcement:s.announcement,ads_enabled:s.ads_enabled,small_enabled:s.small_enabled,rectangle_enabled:s.rectangle_enabled,small_interval:s.small_interval,rectangle_interval:s.rectangle_interval,maintenance_message:s.maintenance_message}}}),onSuccess:onSave,onError:()=>toast.error("Could not save. Reload settings if another admin changed them.")});
 const maint=useMutation({mutationFn:(m:0|15|30|60|120)=>changeMaintenance({data:{revision:initial.revision,minutes:m}}),onSuccess:onSave,onError:()=>toast.error("Maintenance update failed. Reload settings.")});
 const busy=save.isPending||maint.isPending;
 const active=!!initial.maintenance_until&&new Date(initial.maintenance_until).getTime()>Date.now();
 const toggle=(key:"ads_enabled"|"small_enabled"|"rectangle_enabled",label:string)=><div className="flex items-center justify-between gap-3"><label htmlFor={key}>{label}</label><Switch id={key} checked={s[key]} disabled={busy} onCheckedChange={v=>setS(p=>({...p,[key]:v}))}/></div>;
 return <section className="space-y-5 border-b border-border p-4" id="platform-settings"><h2 className="text-lg font-bold">Website & advertising settings</h2>
 <form className="space-y-4" onSubmit={e=>{e.preventDefault();save.mutate();}}>
 <div className="space-y-1"><label htmlFor="display-name">Navigation display name</label><Input id="display-name" maxLength={40} required value={s.display_name} onChange={e=>setS(p=>({...p,display_name:e.target.value}))}/><p className="text-xs text-muted-foreground">Does not change the domain, legal identity, favicon or SEO metadata.</p></div>
 <div className="space-y-1"><label htmlFor="announcement">Site announcement</label><textarea id="announcement" className="w-full rounded-md border bg-background p-2" maxLength={280} value={s.announcement} onChange={e=>setS(p=>({...p,announcement:e.target.value}))}/></div>
 <div className="space-y-3 border-t pt-4"><h3 className="font-semibold">OnClickA feed advertising</h3>{toggle("ads_enabled","Enable feed ads")}{toggle("small_enabled","300 × 100 banner")}{toggle("rectangle_enabled","300 × 250 banner")}
 <label className="block">Small banner every N posts<Input type="number" min={5} max={100} required value={s.small_interval} onChange={e=>setS(p=>({...p,small_interval:Number(e.target.value)}))}/></label>
 <label className="block">Rectangle every N posts<Input type="number" min={10} max={100} required value={s.rectangle_interval} onChange={e=>setS(p=>({...p,rectangle_interval:Number(e.target.value)}))}/></label>
 <p className="text-xs text-muted-foreground">Publisher and banner IDs remain fixed. Consent, production-only isolation and sandbox rules cannot be disabled here.</p></div>
 <div className="space-y-1"><label htmlFor="maintenance-message">Maintenance message</label><textarea id="maintenance-message" className="w-full rounded-md border bg-background p-2" required maxLength={280} value={s.maintenance_message} onChange={e=>setS(p=>({...p,maintenance_message:e.target.value}))}/></div>
 <div className="flex gap-2"><Button disabled={busy} type="submit">Save settings</Button><Button disabled={busy} type="button" variant="outline" onClick={onReload}>Reload</Button></div>
 </form>
 <div className="space-y-3 border-t pt-4"><h3 className="font-semibold">Maintenance mode</h3><p className="text-sm text-muted-foreground">{active?"Active until "+new Date(initial.maintenance_until!).toLocaleString():"Off"}. Blocks normal visitor requests temporarily; admin access, authentication and legal pages remain available. Scheduled jobs are not paused.</p>
 {active?<Button disabled={busy} variant="outline" onClick={()=>maint.mutate(0)}>End maintenance</Button>:<><label htmlFor="maintenance-duration">Duration</label><select id="maintenance-duration" className="ml-2 rounded-md border bg-background p-2" value={minutes} onChange={e=>setMinutes(Number(e.target.value) as typeof minutes)}>{[15,30,60,120].map(m=><option key={m} value={m}>{m} minutes</option>)}</select><Button variant="outline" disabled={busy} onClick={()=>setConfirm(true)}>Start maintenance</Button></>}
 {confirm&&!active&&<div className="space-y-2 rounded-md border p-3"><p>Temporarily restrict normal visitor access for {minutes} minutes? The mode automatically expires. Save the maintenance message before enabling.</p><div className="flex gap-2"><Button variant="outline" onClick={()=>setConfirm(false)}>Cancel</Button><Button variant="destructive" disabled={busy} onClick={()=>maint.mutate(minutes)}>Confirm maintenance</Button></div></div>}</div>
 </section>;
}
function AuditPanel(){
 const {user}=useAuth(),[page,setPage]=useState(0);
 const r=useQuery({queryKey:["platform-audit",user?.id,page],queryFn:()=>listPlatformAudit({data:{page}}),enabled:!!user});
 return <section className="space-y-3 border-b p-4"><h2 className="font-bold">Website settings activity</h2>{r.isPending?<p>Loading…</p>:r.isError?<p>Activity unavailable.</p>:!r.data?.items.length?<p>No settings changes recorded.</p>:r.data.items.map(a=><article key={a.id} className="rounded-md border p-3"><p className="font-semibold">{a.action.replaceAll("_"," ")} · @{a.actor_username}</p><p className="text-xs text-muted-foreground">{new Date(a.created_at).toLocaleString()}</p><details className="mt-2 text-xs"><summary>Changes</summary>{Object.keys(a.new_values).filter(k=>!["revision","updated_at"].includes(k)&&JSON.stringify(a.previous_values[k])!==JSON.stringify(a.new_values[k])).map(k=><p className="break-words" key={k}>{k}: {String(a.previous_values[k]??"—")} → {String(a.new_values[k]??"—")}</p>)}</details></article>)}<div className="flex justify-between"><Button variant="outline" disabled={!page||r.isFetching} onClick={()=>setPage(p=>p-1)}>Previous</Button><Button variant="outline" disabled={!r.data?.more||r.isFetching} onClick={()=>setPage(p=>p+1)}>Next</Button></div></section>;
}
