import {useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {useServerFn} from "@tanstack/react-start";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {authClient} from "@/lib/auth-client";
import {getManagedPageAccounts,getManagedPageResetTarget} from "@/lib/managed-page-accounts.functions";

export function ManagedPageAccountsPanel(){
  const load=useServerFn(getManagedPageAccounts);
  const target=useServerFn(getManagedPageResetTarget);
  const accounts=useQuery({queryKey:["managed-page-accounts"],queryFn:()=>load({}),retry:false});
  const [search,setSearch]=useState("");
  const [busy,setBusy]=useState<string|null>(null);
  const [message,setMessage]=useState("");
  async function requestSetup(id:string,email:string){
    if(busy || !window.confirm("Confirm that you control this mailbox: "+email+". Request a password setup link?"))return;
    setBusy(id);setMessage("");
    try{
      const {email:allowed}=await target({data:{id}});
      const {error}=await authClient.requestPasswordReset({email:allowed,redirectTo:window.location.origin+"/auth"});
      if(error)throw new Error("Password setup request failed");
      setMessage("Request accepted for "+allowed+". Check the mailbox for the password setup link. Delivery and password completion are not yet confirmed.");
    }catch{setMessage("Could not request a password setup link. Check access and email configuration.");}
    finally{setBusy(null);}
  }
  const filtered=accounts.data?.filter(a=>[a.username,a.display_name??"",a.email].some(s=>s.toLowerCase().includes(search.trim().toLowerCase())))??[];
  return <section className="space-y-3 p-4">
    <h2 className="text-lg font-bold">Managed pages · password setup</h2>
    <p className="text-sm text-muted-foreground">Only the designated platform owner can manage these pages. Use a mailbox you control to set a unique password through Neon Auth. No plaintext passwords are saved or displayed. These pages are independently managed by DeepSocial, not their subjects.</p>
    {accounts.isLoading?<p>Loading…</p>:accounts.isError?<p role="alert">Managed pages unavailable or owner access required.</p>:<>
      <p className="text-sm">{accounts.data?.length??0} managed pages</p>
      <Input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search managed pages"/>
      {message&&<p role="status" className="rounded-md border p-2 text-sm">{message}</p>}
      <ul className="divide-y">{filtered.map(a=><li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
        <div className="min-w-0"><strong>{(a.display_name??a.username).replace(/ \(Unofficial\)$/,"")}</strong><p className="break-all text-xs text-muted-foreground">@{a.username} · {a.email}</p></div>
        <Button size="sm" variant="outline" disabled={busy!==null} onClick={()=>void requestSetup(a.id,a.email)}>{busy===a.id?"Requesting…":"Set password via email"}</Button>
      </li>)}</ul>
    </>}
  </section>;
}
