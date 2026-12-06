import { feedAdSizesAfter, type FeedAdSize } from "@/lib/feed-ad-plan";

const configs = {
 small: {width:320,height:50,src:import.meta.env["VITE_ONCLICKA_SMALL_BANNER_URL"]},
 rectangle: {width:300,height:250,src:import.meta.env["VITE_ONCLICKA_RECTANGLE_URL"]}
} as const;

function validAdUrl(value:unknown):string|null {
 if(typeof value!=="string"||!value.trim())return null;
 try {
   const url=new URL(value);
   return url.protocol==="https:" && !url.username && !url.password ? url.href:null;
 } catch {return null;}
}
function OnClickABanner({size,position}:{size:FeedAdSize;position:number}) {
 const config=configs[size];
 const src=validAdUrl(config.src);
 // No fake creatives, blank gaps, or network requests until publisher URLs are configured.
 if(!src)return null;
 return <aside aria-label="Advertisement" data-testid={`feed-ad-${size}-${position}`} className="flex flex-col items-center border-b border-border py-3">
   <span className="mb-1 text-[10px] uppercase tracking-wide text-muted-foreground">Advertisement</span>
   <iframe title={`OnClickA ${config.width} × ${config.height} advertisement`} src={src}
      width={config.width} height={config.height} loading="lazy" referrerPolicy="strict-origin-when-cross-origin"
      sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms"
      className="block max-w-full border-0" style={{width:config.width,height:config.height}} />
 </aside>;
}
export function FeedAdsAfter({position}:{position:number}){
 return <>{feedAdSizesAfter(position).map(size=><OnClickABanner key={size} size={size} position={position}/>)}</>;
}
