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
 const state=useQuery({queryKey:key,queryFn:()=>status({data:{followingId:userId}}),enabled:!!user&&user.id!==userId,staleTime:0,
  ...(initialFollowing!==undefined?{initialData:{following:initialFollowing,followedBy:false,requested:false,requiresApproval:false}}:{})});
 const mutation=useMutation({mutationFn:()=>toggle({data:{followingId:userId}}),onSuccess:result=>{
   client.setQueryData(key,{...state.data,following:result.following,requested:result.requested});
   void client.invalidateQueries({queryKey:["follow-status"]});
   void client.invalidateQueries({queryKey:["follow-requests"]});
   if(result.requested)toast.success("Follow request sent");
   void client.invalidateQueries({queryKey:["follow-counts",userId]});
   void client.invalidateQueries({queryKey:["follow-counts",user?.id]});
   void client.invalidateQueries({queryKey:["follow-list"]});
   void client.invalidateQueries({queryKey:["feed","following"]});
   void client.invalidateQueries({queryKey:["people-directory"]});
 },onError:()=>toast.error("Could not update follow. Please try again.")});
 if(!user||user.id===userId)return null;
 const following=!!state.data?.following;
 const requested=!!state.data?.requested;
 const label=following?"Following":requested?"Requested":state.data?.requiresApproval?"Request follow":"Follow";
 return <Button type="button" aria-label={following?"Unfollow account":requested?"Cancel follow request":label} onClick={()=>state.isError?void state.refetch():mutation.mutate()}
   disabled={state.isFetching||mutation.isPending} variant={following||requested?"outline":"default"}
   className="shrink-0 rounded-full px-4 font-bold">{state.isLoading||mutation.isPending?"…":state.isError?"Retry":label}</Button>;
}
