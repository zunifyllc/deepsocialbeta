import {platformIdentityLabel} from "@/lib/platform-identity";
import {cn} from "@/lib/utils";

type Props={profileId:string;verified?:boolean|undefined;className?:string;showLabel?:boolean};
export function VerificationBadge({profileId,verified,className,showLabel=false}:Props){
  if(!verified)return null;
  const platformLabel=platformIdentityLabel(profileId,verified);
  const team=platformLabel!==null;
  const label=platformLabel??"Verified account";
  return <span className={cn("inline-flex max-w-full items-center gap-1.5 align-middle",className)} title={label}>
    <svg role="img" aria-label={label} viewBox="0 0 24 24" className={cn("h-[1em] w-[1em] min-w-4 min-h-4 shrink-0",team?"text-emerald-600 dark:text-emerald-500":"text-blue-600 dark:text-blue-400")}>
      <path fill="currentColor" d="M12 1.6 15 3.5 18.5 3.7 20 7 22.4 9.5 21.5 13 21.6 16.5 18.5 18.5 16.5 21.6 13 21.5 9.5 22.4 7 20 3.7 18.5 3.5 15 1.6 12 3.5 9 3.7 5.5 7 4 9.5 1.6Z"/>
      <path d="m7.6 12.1 2.8 2.8 6-6.3" stroke="white" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
    {team && showLabel && <span className="rounded-full border border-emerald-600/30 bg-emerald-600/10 px-2 py-0.5 text-xs font-semibold leading-snug text-emerald-700 dark:text-emerald-300">{label}</span>}
  </span>;
}
