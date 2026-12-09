import { useEffect, useState } from "react";
import {usePlatformSettings} from "@/hooks/use-platform-settings";
import { type FeedAdSize } from "@/lib/feed-ad-plan";
import { SITE_URL } from "@/lib/site";
import { useAdConsent } from "@/lib/ad-consent";

// Publisher-supplied 300x100 small spot and provisional 300x250 rectangle spot.
const configs = {
 small: {width:300,height:100,spot:"6156466"},
 rectangle: {width:300,height:250,spot:"6156465"}
} as const;

function validSpot(value:unknown):string|null {
 return typeof value==="string" && /^\d{1,12}$/.test(value) ? value : null;
}

// Keep third-party JavaScript in an opaque-origin frame. The ad network cannot
// read the authenticated React app's DOM or browser storage. One spot per frame.
function bannerDocument(spot:string) {
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;padding:0;background:transparent}body{display:flex;justify-content:center;align-items:flex-start;overflow:hidden}</style><script async src="https://js.onclckmn.com/static/onclicka.js" data-admpid="475305"></script></head><body><div data-banner-id="${spot}"></div></body></html>`;
}

function OnClickABanner({size,position}:{size:FeedAdSize;position:number}) {
 const config=configs[size];
 const spot=validSpot(config.spot);
 const [live,setLive]=useState(false);
 const consent=useAdConsent();
 useEffect(()=>{
   // Do not generate publisher traffic from previews or local development.
   setLive(window.location.origin===SITE_URL);
 },[]);
 if(!spot || !live || consent!=="accepted" || (size==="small" && spot===configs.rectangle.spot))return null;
 return <aside aria-label="Advertisement" data-testid={`feed-ad-${size}-${position}`} className="flex flex-col items-center border-b border-border py-3">
   <span className="mb-1 text-[10px] uppercase tracking-wide text-muted-foreground">Advertisement</span>
   {live && <iframe title={`OnClickA ${config.width} × ${config.height} advertisement`} srcDoc={bannerDocument(spot)}
      width={config.width} height={config.height} loading="lazy" referrerPolicy="strict-origin-when-cross-origin"
      sandbox="allow-scripts allow-popups allow-forms"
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
   const media=window.matchMedia("(min-width: 1280px)");
   const update=()=>setEligible(window.location.origin===SITE_URL&&media.matches);
   update();
   media.addEventListener("change",update);
   return ()=>media.removeEventListener("change",update);
 },[]);
 const config=configs.rectangle;
 const spot=validSpot(config.spot);
 if(!settings.ads_enabled||!settings.rectangle_enabled||!eligible||consent!=="accepted"||!spot)return null;
 return <aside aria-label="Advertisement" data-testid="sidebar-onclicka-ad" className="flex w-full flex-col items-center overflow-hidden rounded-2xl border border-border bg-background px-2 py-2">
   <span className="mb-1 text-[10px] uppercase tracking-wide text-muted-foreground">Advertisement</span>
   <iframe title="OnClickA sidebar 300 × 250 advertisement" srcDoc={bannerDocument(spot)} width={300} height={250}
     loading="lazy" referrerPolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-popups allow-forms"
     className="block max-w-full border-0" style={{width:300,height:250}}/>
 </aside>;
}
