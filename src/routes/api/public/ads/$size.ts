import {createFileRoute} from "@tanstack/react-router";
import {bannerFrameHeaders,isOnClickABannerSize,renderOnClickABanner} from "@/lib/onclicka-banner-document";
import {SITE_URL} from "@/lib/site";

export const Route=createFileRoute("/api/public/ads/$size")({
 staticData:{sitemap:false},
 server:{handlers:{GET:({request,params})=>{
  const headers=bannerFrameHeaders();
  const origin=new URL(request.url).origin;
  if(origin!==SITE_URL||process.env["VERCEL_ENV"]!=="production")return new Response("Banner available only in production",{status:403,headers});
  if(!isOnClickABannerSize(params.size))return new Response("Unknown banner",{status:404,headers});
  // Serve a banner only as a framed navigation, never a direct visit or preview.
  if(request.headers.get("sec-fetch-dest")!=="iframe")return new Response("Advertisement frame",{status:200,headers});
  const referrer=request.headers.get("referer");
  if(referrer&&(!referrer.startsWith(SITE_URL+"/")&&referrer!==SITE_URL))return new Response("Invalid embedding origin",{status:403,headers});
  return new Response(renderOnClickABanner(params.size),{headers});
 }}}
});
