import {useQuery} from "@tanstack/react-query";
import {useAuth} from "@/hooks/use-auth";
import {getNavigationUnread} from "@/lib/navigation.functions";
export function useNavigationUnread(){
 const {user}=useAuth();
 return useQuery({queryKey:["navigation-unread",user?.id],queryFn:()=>getNavigationUnread(),enabled:!!user,staleTime:8000,refetchInterval:15000,refetchIntervalInBackground:false}).data;
}
