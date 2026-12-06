import {useMutation,useQuery,useQueryClient} from "@tanstack/react-query";
import {useServerFn} from "@tanstack/react-start";
import {toggleFollow,getFollowStatus} from "@/lib/follows.functions";
import {useAuth} from "@/hooks/use-auth";
import {Button} from "@/components/ui/button";
import {toast} from "sonner";

export function FollowButton({userId,initialFollowing}:{userId:string;initialFollowing?:boolean|undefined}){
 const {user}=useAuth(), client=useQueryClient();
 const toggle=useServerFn(toggleFollow),status=useServerFn(getFollowStatus);
 const key=["follow-status",user?.id,userId];
 const state=useQuery({queryKey:key,queryFn:()=>status({data:{followingId:userId}}),enabled:!!user&&user.id!==userId,staleTime:30_000,
  ...(initialFollowing!==undefined?{initialData:{following:initialFollowing,followedBy:false}}:{})});
 const mutation=useMutation({mutationFn:()=>toggle({data:{followingId:userId}}),onSuccess:result=>{
   client.setQueryData(key,{...state.data,following:result.following});
   void client.invalidateQueries({queryKey:["follow-counts",userId]});
   void client.invalidateQueries({queryKey:["follow-counts",user?.id]});
   void client.invalidateQueries({queryKey:["follow-list"]});
   void client.invalidateQueries({queryKey:["feed","following"]});
   void client.invalidateQueries({queryKey:["people-directory"]});
 },onError:()=>toast.error("Could not update follow. Please try again.")});
 if(!user||user.id===userId)return null;
 const following=!!state.data?.following;
 return <Button type="button" aria-label={following?"Unfollow account":"Follow account"} onClick={()=>state.isError?void state.refetch():mutation.mutate()}
   disabled={state.isLoading||mutation.isPending} variant={following?"outline":"default"}
   className="shrink-0 rounded-full px-4 font-bold">{state.isLoading||mutation.isPending?"…":state.isError?"Retry":following?"Following":"Follow"}</Button>;
}
