import {createFileRoute} from "@tanstack/react-router";
import {randomUUID,timingSafeEqual} from "node:crypto";
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
async function handle(request:Request){
 const secret=process.env["PRIVATE_DM_MEDIA_CLEANUP_SECRET"];
 const supplied=request.headers.get("authorization")??"";
 if(!secret||secret.length<32||process.env["PRIVATE_DM_MEDIA_CLEANUP_ENABLED"]!=="true")return Response.json({error:"Unavailable"},{status:404,headers});
 const expected=Buffer.from("Bearer "+secret),actual=Buffer.from(supplied);
 if(expected.length!==actual.length||!timingSafeEqual(expected,actual))return Response.json({error:"Unauthorized"},{status:401,headers});
 const {privateMediaConfigured,objectRequest}=await import("@/lib/private-media.server");if(!privateMediaConfigured())return Response.json({error:"Unavailable"},{status:503,headers});
 const {q,one}=await import("@/lib/neon/core.server");
 const claim=randomUUID();
 const rows=await q<{asset_id:string}>("select asset_id from public.claim_dm_media_cleanup(5,$1::uuid)",[claim]);
 let removed=0,failed=0;
 // Small bounded batches; do not log keys, content, or storage credentials.
 for(const row of rows)try{
  const r=await objectRequest(row.asset_id,"DELETE");await r.body?.cancel();
  if(!r.ok&&r.status!==404){failed++;continue;}
  const done=await one<{ok:boolean}>("select public.complete_dm_media_cleanup($1::uuid,$2::uuid) as ok",[row.asset_id,claim]);
  if(done?.ok)removed++;else failed++;
 }catch{failed++;}
 return Response.json({claimed:rows.length,removed,failed},{headers,status:failed?503:200});
}
export const Route=createFileRoute("/api/private-dm-media-cleanup")({staticData:{sitemap:false},server:{handlers:{POST:async({request})=>{try{return await handle(request);}catch{return Response.json({error:"Cleanup unavailable"},{status:503,headers});}}}}});
