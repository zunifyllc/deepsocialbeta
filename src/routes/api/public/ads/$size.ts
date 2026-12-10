import {createFileRoute} from "@tanstack/react-router";
export const Route=createFileRoute("/api/public/ads/$size")({
 staticData:{sitemap:false},
 server:{handlers:{GET:()=>new Response("Ad frame moved",{status:410,headers:{"Cache-Control":"no-store"}})}}
});
