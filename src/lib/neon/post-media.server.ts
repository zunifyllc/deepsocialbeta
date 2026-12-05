import {q} from "./core.server";
/** Only callback-registered UploadThing media owned by the session user can be newly attached. */
export async function assertPostMediaOwned(userId:string, urls:string[], existing:string[]=[]){
 const added=[...new Set(urls)].filter(url=>!existing.includes(url));
 if(!added.length)return;
 const rows=await q<{public_url:string}>(`select public_url from public.media_assets
   where owner_id=$1::uuid and purpose='media' and public_url=any($2::text[])`,[userId,added]);
 const allowed=new Set(rows.map(row=>row.public_url));
 if(added.some(url=>!allowed.has(url)))throw new Error("Attach only your own uploaded media.");
}
