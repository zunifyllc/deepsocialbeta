import {useQuery,useMutation,useQueryClient} from "@tanstack/react-query";
import {useServerFn} from "@tanstack/react-start";
import {useAuth} from "@/hooks/use-auth";
import {getMyFollowListPrivacy,setMyFollowListPrivacy,type FollowListKind} from "@/lib/follow-lists.functions";
import {Switch} from "@/components/ui/switch";
import {toast} from "sonner";

export function FollowListPrivacySettings(){
 const {user}=useAuth(),client=useQueryClient(),get=useServerFn(getMyFollowListPrivacy),save=useServerFn(setMyFollowListPrivacy);
 const key=["follow-list-privacy",user?.id];
 const state=useQuery({queryKey:key,queryFn:()=>get({}),enabled:!!user});
 const mutation=useMutation({mutationFn:(data:{kind:FollowListKind;hidden:boolean})=>save({data}),onSuccess:row=>{client.setQueryData(key,row);void client.invalidateQueries({queryKey:["follow-list"]});toast.success("Follow list privacy saved.");},onError:()=>toast.error("Could not save privacy. Please try again.")});
 return <section className="border-b border-border p-4"><h2 className="mb-1 text-lg font-bold">Followers & following visibility</h2><p className="mb-4 text-sm text-muted-foreground">Choose who can open your lists. They are visible to signed-in visitors by default. Hiding a list does not hide its count or prevent people from seeing connections through other public profiles. You can always see your own lists.</p>
 {state.isLoading?<p>Loading privacy settings…</p>:state.isError?<p role="alert">Could not load privacy settings. <button className="underline" onClick={()=>void state.refetch()}>Retry</button></p>:state.data&&<div className="divide-y divide-border rounded-lg border border-border bg-card">
 {(["followers","following"] as const).map(kind=><div key={kind} className="flex items-center justify-between gap-4 p-4"><label htmlFor={"hide-"+kind} className="min-w-0"><span className="block font-medium">Hide {kind} list</span><span className="block text-sm text-muted-foreground">Only you can open this list when enabled.</span></label><Switch id={"hide-"+kind} checked={kind==="followers"?state.data.hide_followers:state.data.hide_following} disabled={mutation.isPending} onCheckedChange={hidden=>mutation.mutate({kind,hidden})}/></div>)}
 </div>}
 </section>;
}
