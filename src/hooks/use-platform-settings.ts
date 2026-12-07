import {useQuery} from "@tanstack/react-query";
import {getPublicPlatformSettings} from "@/lib/platform-settings.functions";
import {PUBLIC_DEFAULTS} from "@/lib/platform-settings.types";
export function usePlatformSettings(){
 const r=useQuery({queryKey:["platform-public-settings"],queryFn:()=>getPublicPlatformSettings(),staleTime:15000,refetchInterval:30000,refetchIntervalInBackground:false});
 return r.isError?PUBLIC_DEFAULTS:r.data??PUBLIC_DEFAULTS;
}
