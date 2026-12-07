import {createFileRoute} from "@tanstack/react-router";
const headers={"Cache-Control":"private, no-store, max-age=0","X-Content-Type-Options":"nosniff","Cross-Origin-Resource-Policy":"same-origin","Content-Security-Policy":"default-src 'none'; sandbox","X-Robots-Tag":"noindex, nofollow"};
function error(status:number,message:string){return Response.json({error:message},{status,headers});}
async function handle(request:Request){
 const {getSessionUserId}=await import("@/lib/auth.server");
 const {one}=await import("@/lib/neon/core.server");
 const {validMediaId,privateMediaConfigured,MAX_PRIVATE_MEDIA,detectMedia,mediaDigest,objectRequest}=await import("@/lib/private-media.server");
 const viewer=await getSessionUserId(request.headers);
 if(!viewer)return error(401,"Sign in required");
 const url=new URL(request.url);
 if(!privateMediaConfigured())return error(503,"Private attachments unavailable");
 if(request.method==="GET"){
  if(url.searchParams.get("status")==="1")return Response.json({enabled:true},{headers});
  const id=url.searchParams.get("id");if(!validMediaId(id))return error(404,"Attachment unavailable");
  const asset=await one<{mime:string;byte_size:number}>("select mime,byte_size from public.private_dm_media where id=$1::uuid and public.can_access_dm_attachment(id,$2::uuid)",[id,viewer]);if(!asset)return error(404,"Attachment unavailable");
  const range=request.headers.get("range");
  if(range&&!/^bytes=(?:\d{1,10}-\d{0,10}|-\d{1,10})$/.test(range))return error(416,"Invalid range");
  const upstream=await objectRequest(id,"GET",range?{range}:{});
  if(upstream.status===416){await upstream.body?.cancel();return error(416,"Invalid range");}
  if(!upstream.ok||![200,206].includes(upstream.status)){await upstream.body?.cancel();return error(404,"Attachment unavailable");}
  const out=new Headers(headers);out.set("Content-Type",asset.mime);out.set("Content-Disposition","inline");out.set("Accept-Ranges","bytes");
  for(const key of ["content-length","content-range"]){const value=upstream.headers.get(key);if(value)out.set(key,value);}
  return new Response(upstream.body,{status:upstream.status,headers:out});
 }
 // Same-origin authenticated uploads only; no direct public upload URLs.
 if(request.headers.get("origin")!==url.origin)return error(403,"Invalid origin");
 const id=url.searchParams.get("id"),conversation=url.searchParams.get("conversationId");
 if(!validMediaId(id)||!validMediaId(conversation))return error(400,"Invalid attachment");
 const claimed=Number(request.headers.get("content-length"));
 if(claimed>MAX_PRIVATE_MEDIA)return error(413,"Maximum file size is 3 MB");
 const permitted=await one<{allowed:boolean}>("select public.can_send_dm_attachment($1::uuid,$2::uuid) as allowed",[conversation,viewer]);if(!permitted?.allowed)return error(403,"Attachment unavailable");
 await (await import("@/lib/neon/safety.server")).consumeSocialQuota(viewer,"message");
 if(!request.body)return error(400,"Empty attachment");
 const chunks:Uint8Array[]=[];let length=0;const reader=request.body.getReader();
 try{for(;;){const {value,done}=await reader.read();if(done)break;if(value){length+=value.byteLength;if(length>MAX_PRIVATE_MEDIA){await reader.cancel();return error(413,"Maximum file size is 3 MB");}chunks.push(value);}}}finally{reader.releaseLock();}
 const bytes=new Uint8Array(length);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
 const mime=detectMedia(bytes);if(!mime||mime!==request.headers.get("content-type"))return error(415,"Unsupported file type");
 const reservation=await one<{state:string}>("select public.reserve_dm_attachment($1::uuid,$2::uuid,$3::uuid,$4,$5,$6) as state",[id,conversation,viewer,mime,length,mediaDigest(bytes)]);
 if(reservation?.state==="ready")return Response.json({ok:true},{headers});
 if(reservation?.state!=="reserved")return error(409,"Attachment unavailable");
 try{
  const uploaded=await objectRequest(id,"PUT",{bytes,mime});await uploaded.body?.cancel();if(!uploaded.ok)throw new Error("Upload failed");
  const done=await one<{id:string}>("select public.finalize_dm_attachment($1::uuid,$2::uuid) as id",[id,viewer]);if(!done?.id)throw new Error("Finalize failed");
  return Response.json({ok:true},{headers});
 }catch{
  // If the DB response was lost after commit, do NOT delete a completed object.
  // Keep failed reservations counted until a cleanup operator verifies deletion.
  const state=await one<{state:string}>("select state from public.private_dm_media where id=$1::uuid and owner_id=$2::uuid",[id,viewer]).catch(()=>null);
  if(state?.state==="ready")return Response.json({ok:true},{headers});
  if(state?.state==="reserved")try{const removed=await objectRequest(id,"DELETE");await removed.body?.cancel();if(removed.ok||removed.status===404)await one("update public.private_dm_media set state='removed' where id=$1::uuid and owner_id=$2::uuid and state='reserved' returning id",[id,viewer]);}catch{}
  return error(503,"Attachment could not be sent");
 }
}
async function safe(request:Request){try{return await handle(request);}catch{return error(503,"Attachment service unavailable");}}
export const Route=createFileRoute("/api/private-dm-media")({staticData:{sitemap:false},server:{handlers:{GET:({request})=>safe(request),POST:({request})=>safe(request)}}});
