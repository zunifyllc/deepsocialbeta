import {useEffect,useRef,useState} from "react";
import {usePlatformSettings} from "@/hooks/use-platform-settings";
import {feedBannerAfter} from "@/lib/feed-ad-plan";
import {SITE_URL} from "@/lib/site";
import {useAdConsent} from "@/lib/ad-consent";
import {AD_FRAME_ORIGIN,externalBannerUrl,SIDEBAR_SPOT,type FeedBannerSpot} from "@/lib/onclicka-banner-document";

function useProduction(){
 const [live,setLive]=useState(false);
 useEffect(()=>{setLive(window.location.origin===SITE_URL);},[]);
 return live;
}
/** Warm only the isolated host once an eligible slot exists. No auction or refresh. */
function useAdPreconnect(eligible:boolean){
 useEffect(()=>{
  if(!eligible||document.querySelector('link[data-deepsocial-ad-preconnect]'))return;
  const link=document.createElement("link");
  link.rel="preconnect";link.href=AD_FRAME_ORIGIN;link.dataset['deepsocialAdPreconnect']="true";
  document.head.appendChild(link);
 },[eligible]);
}

function FeedBanner({spot,position}:{spot:FeedBannerSpot;position:number}){
 const ref=useRef<HTMLElement>(null);
 const [near,setNear]=useState(false);
 useEffect(()=>{
  const node=ref.current;
  if(!node)return;
  if(!("IntersectionObserver" in window)){setNear(true);return;}
  const observer=new IntersectionObserver(entries=>{
   if(entries.some(entry=>entry.isIntersecting)){setNear(true);observer.disconnect();}
  },{rootMargin:"400px 0px"});
  observer.observe(node);
  return ()=>observer.disconnect();
 },[]);
 return <aside ref={ref} aria-label="Advertisement" data-testid={`feed-ad-rectangle-${position}`} data-banner-spot={spot} className="flex min-h-[280px] flex-col items-center border-b border-border py-3">
  <span className="mb-1 text-[10px] uppercase tracking-wide text-muted-foreground">Advertisement</span>
  {near&&<iframe title="OnClickA feed 300 × 250 advertisement" src={externalBannerUrl(spot)} width={300} height={250} loading="eager" referrerPolicy="origin" sandbox="allow-scripts allow-same-origin allow-popups allow-forms" className="block max-w-full border-0" style={{width:300,height:250}}/>}
 </aside>;
}
export function FeedAdsAfter({position}:{position:number}){
 const settings=usePlatformSettings();
 const live=useProduction();
 const consent=useAdConsent();
 const spot=feedBannerAfter(position,settings.rectangle_interval);
 const eligible=live&&consent!=="declined"&&settings.ads_enabled&&settings.rectangle_enabled&&spot!==null;
 useAdPreconnect(eligible);
 if(!eligible||!spot)return null;
 return <FeedBanner key={spot} spot={spot} position={position}/>;
}
export function SidebarOnClickAAd(){
 const settings=usePlatformSettings();
 const consent=useAdConsent();
 const live=useProduction();
 const [desktop,setDesktop]=useState(false);
 useEffect(()=>{
  const media=window.matchMedia("(min-width: 1024px)");
  const update=()=>setDesktop(media.matches);
  update();media.addEventListener("change",update);
  return ()=>media.removeEventListener("change",update);
 },[]);
 const eligible=live&&desktop&&consent!=="declined"&&settings.ads_enabled&&settings.rectangle_enabled;
 useAdPreconnect(eligible);
 if(!eligible)return null;
 return <aside aria-label="Advertisement" data-testid="sidebar-onclicka-ad" className="flex w-full flex-col items-center overflow-hidden rounded-2xl border border-border bg-background py-2">
  <span className="mb-1 text-[10px] uppercase tracking-wide text-muted-foreground">Advertisement</span>
  <iframe title="OnClickA sidebar 300 × 250 advertisement" src={externalBannerUrl(SIDEBAR_SPOT)} width={300} height={250} loading="eager" referrerPolicy="origin" sandbox="allow-scripts allow-same-origin allow-popups allow-forms" className="block max-w-full border-0" style={{width:300,height:250}}/>
 </aside>;
}
