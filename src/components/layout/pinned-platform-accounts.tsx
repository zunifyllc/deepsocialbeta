import {Link} from "@tanstack/react-router";
import {useQuery} from "@tanstack/react-query";
import {Pin} from "lucide-react";
import {useAuth} from "@/hooks/use-auth";
import {getPinnedPlatformAccounts} from "@/lib/pinned-platform-accounts.functions";
import {platformIdentityLabel} from "@/lib/platform-identity";
import {VerificationBadge} from "@/components/ui/verification-badge";
import {ResilientImage} from "@/components/ui/resilient-image";

export function PinnedPlatformAccounts(){
 const {user,isLoading:authLoading}=useAuth();
 const {data,isPending,isError,refetch}=useQuery({
  queryKey:["pinned-platform-accounts",user?.id??"anonymous"],
  queryFn:()=>getPinnedPlatformAccounts(),
  enabled:!authLoading,
  staleTime:0,
  refetchOnMount:"always",
  refetchOnWindowFocus:true,
 });
 if(!authLoading&&!isPending&&!isError&&!data?.length)return null;
 return <section aria-label="Pinned official accounts" className="border-b border-border px-3 py-3 sm:px-4" data-testid="pinned-platform-accounts">
  <div className="mb-3 flex items-center gap-2">
   <Pin className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true"/>
   <div><h2 className="text-sm font-bold">Official DeepSocial team</h2><p className="text-xs text-muted-foreground">Pinned accounts · Platform, support and founders</p></div>
  </div>
  {authLoading||isPending?<p className="text-xs text-muted-foreground">Loading official accounts…</p>:isError?<p role="alert" className="text-xs text-muted-foreground">Official accounts unavailable. <button className="underline" onClick={()=>void refetch()}>Retry</button></p>:
   <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
    {data?.map(p=><Link key={p.id} to="/$username" params={{username:p.username}} className="flex min-w-0 items-center gap-2 rounded-xl border border-border px-2.5 py-2 transition-colors hover:bg-accent/60">
     <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted font-bold">{p.avatar_url?<ResilientImage src={p.avatar_url} alt="" className="h-full w-full object-cover"/>:(p.display_name??p.username).charAt(0).toUpperCase()}</div>
     <div className="min-w-0 flex-1"><div className="flex items-center gap-1"><span className="break-words text-sm font-semibold">{p.display_name??p.username}</span><VerificationBadge profileId={p.id} verified={p.is_verified}/></div>
     <p className="break-all text-xs text-muted-foreground">@{p.username}</p>
     <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">{platformIdentityLabel(p.id,p.is_verified)}</p></div>
    </Link>)}
   </div>}
 </section>;
}
