import {q} from "./core.server";
/** Only callback-registered media can be newly attached. Preserve legacy image references. */
export async function assertPostMediaOwned(userId:string,urls:string[],existing:string[]=[]){
 const unique=[...new Set(urls)];
 if(unique.length!==urls.length||unique.length>4)throw new Error("Invalid attachment count.");
 if(!unique.length)return;
 const rows=await q<{public_url:string;media_kind:string}>(`select public_url,media_kind from public.media_assets where owner_id=$1::uuid and purpose='media' and public_url=any($2::text[])`,[userId,unique]);
 const owned=new Map(rows.map(row=>[row.public_url,row.media_kind]));
 if(unique.some(url=>!existing.includes(url)&&!owned.has(url)))throw new Error("Attach only your own uploaded media.");
 if(rows.some(row=>row.media_kind==="video")&&unique.length!==1)throw new Error("Attach one video or up to four images, not both.");
}
