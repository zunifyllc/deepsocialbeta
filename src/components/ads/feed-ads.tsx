import { useEffect, useState } from "react";
import { feedAdSizesAfter, type FeedAdSize } from "@/lib/feed-ad-plan";
import { SITE_URL } from "@/lib/site";

// Publisher-supplied spot 6156465 is provisionally assigned to the 300x250 slot.
// The publisher must confirm its size and supply a separate 320x50 spot.
const configs = {
 small: {width:320,height:50,spot:import.meta.env["VITE_ONCLICKA_SMALL_BANNER_ID"]},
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
 useEffect(()=>{
   // Do not generate publisher traffic from previews or local development.
   setLive(window.location.origin===SITE_URL);
 },[]);
 if(!spot || (size==="small" && spot===configs.rectangle.spot))return null;
 return <aside aria-label="Advertisement" data-testid={`feed-ad-${size}-${position}`} className="flex flex-col items-center border-b border-border py-3">
   <span className="mb-1 text-[10px] uppercase tracking-wide text-muted-foreground">Advertisement</span>
   {live && <iframe title={`OnClickA ${config.width} × ${config.height} advertisement`} srcDoc={bannerDocument(spot)}
      width={config.width} height={config.height} loading="lazy" referrerPolicy="strict-origin-when-cross-origin"
      sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms"
      className="block max-w-full border-0" style={{width:config.width,height:config.height}} />}
 </aside>;
}

export function FeedAdsAfter({position}:{position:number}){
 return <>{feedAdSizesAfter(position).map(size=><OnClickABanner key={size} size={size} position={position}/>)}</>;
}
