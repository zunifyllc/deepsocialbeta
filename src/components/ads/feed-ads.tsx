import { useEffect, useState } from "react";
import {usePlatformSettings} from "@/hooks/use-platform-settings";
import { type FeedAdSize } from "@/lib/feed-ad-plan";
import { SITE_URL } from "@/lib/site";
import { useAdConsent } from "@/lib/ad-consent";
import { ONCLICKA_BANNERS, externalBannerUrl } from "@/lib/onclicka-banner-document";

// Share the confirmed spot IDs with the isolated HTML document.
const configs = {
 small: ONCLICKA_BANNERS["300x100"],
 rectangle: ONCLICKA_BANNERS["300x250"]
} as const;

function validSpot(value:unknown):string|null {
 return typeof value==="string" && /^\d{1,12}$/.test(value) ? value : null;
}

// Use a real document URL rather than an about:srcdoc document. Keep the
// provider's code isolated from sessions, application storage and the app DOM.
const bannerUrl=(size:FeedAdSize)=>externalBannerUrl(size==="small"?"300x100":"300x250");

function OnClickABanner({size,position}:{size:FeedAdSize;position:number}) {
 const config=configs[size];
 const spot=validSpot(config.spot);
 const [live,setLive]=useState(false);
 const consent=useAdConsent();
 useEffect(()=>{
   // Do not generate publisher traffic from previews or local development.
   setLive(window.location.origin===SITE_URL);
 },[]);
 if(!spot || !live || consent==="declined" || (size==="small" && spot===configs.rectangle.spot))return null;
 return <aside aria-label="Advertisement" data-testid={`feed-ad-${size}-${position}`} className="flex flex-col items-center border-b border-border py-3">
   <span className="mb-1 text-[10px] uppercase tracking-wide text-muted-foreground">Advertisement</span>
   {live && <iframe title={`OnClickA ${config.width} × ${config.height} advertisement`} src={bannerUrl(size)}
      width={config.width} height={config.height} loading="lazy" referrerPolicy="origin"
      sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
      className="block max-w-full border-0" style={{width:config.width,height:config.height}} />}
 </aside>;
}

export function FeedAdsAfter({position}:{position:number}){
 const settings=usePlatformSettings();
 if(!settings.ads_enabled||!Number.isSafeInteger(position)||position<1)return null;
 const sizes:FeedAdSize[]=[];
 if(settings.small_enabled&&position%settings.small_interval===0)sizes.push("small");
 if(settings.rectangle_enabled&&position%settings.rectangle_interval===0)sizes.push("rectangle");
 return <>{sizes.map(size=><OnClickABanner key={size} size={size} position={position}/>)}</>;
}

// Desktop placement above trends. Use the existing rectangle spot provisionally;
// do not load hidden mobile ads or generate preview impressions.
export function SidebarOnClickAAd(){
 const settings=usePlatformSettings();
 const consent=useAdConsent();
 const [eligible,setEligible]=useState(false);
 useEffect(()=>{
   const media=window.matchMedia("(min-width: 1024px)");
   const update=()=>setEligible(window.location.origin===SITE_URL&&media.matches);
   update();
   media.addEventListener("change",update);
   return ()=>media.removeEventListener("change",update);
 },[]);
 const config=configs.rectangle;
 const spot=validSpot(config.spot);
 if(!settings.ads_enabled||!settings.rectangle_enabled||!eligible||consent==="declined"||!spot)return null;
 return <aside aria-label="Advertisement" data-testid="sidebar-onclicka-ad" className="flex w-full flex-col items-center overflow-hidden rounded-2xl border border-border bg-background py-2">
   <span className="mb-1 text-[10px] uppercase tracking-wide text-muted-foreground">Advertisement</span>
   <iframe title="OnClickA sidebar 300 × 250 advertisement" src={bannerUrl("rectangle")} width={300} height={250}
     loading="eager" referrerPolicy="origin" sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
     className="block max-w-full border-0" style={{width:300,height:250}}/>
 </aside>;
}
