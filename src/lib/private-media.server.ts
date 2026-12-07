import {AwsClient} from "aws4fetch";
import {createHash} from "node:crypto";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const validMediaId=(id:string|null):id is string=>!!id&&UUID.test(id);
export const MAX_PRIVATE_MEDIA=3*1024*1024;
export function mediaDigest(bytes:Uint8Array){return createHash("sha256").update(bytes).digest("hex");}
export function detectMedia(bytes:Uint8Array):string|null{
 if(bytes.length<16)return null;
 const head=Buffer.from(bytes.subarray(0,16));
 if(head[0]===255&&head[1]===216&&head[2]===255)return "image/jpeg";
 if(head.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return "image/png";
 if(head.toString("ascii",0,4)==="RIFF"&&head.toString("ascii",8,12)==="WEBP")return "image/webp";
 if(head.toString("ascii",4,8)==="ftyp")return "video/mp4";
 if(head.subarray(0,4).equals(Buffer.from([26,69,223,163])))return "video/webm";
 return null;
}
function config(){
 const endpoint=process.env["PRIVATE_MEDIA_S3_ENDPOINT"],region=process.env["PRIVATE_MEDIA_S3_REGION"],accessKeyId=process.env["PRIVATE_MEDIA_S3_ACCESS_KEY_ID"],secretAccessKey=process.env["PRIVATE_MEDIA_S3_SECRET_ACCESS_KEY"];
 if(process.env["PRIVATE_DM_MEDIA_ENABLED"]!=="true"||!endpoint||!region||!accessKeyId||!secretAccessKey)return null;
 const url=new URL(endpoint);
 if(url.protocol!=="https:"||!url.hostname.endsWith(".aws.neon.tech")||!url.hostname.includes(".storage.")||url.pathname!=="/"||url.search||url.username||url.password)return null;
 return {url,region,accessKeyId,secretAccessKey};
}
export function privateMediaConfigured(){try{return !!config();}catch{return false;}}
export async function objectRequest(id:string,method:"PUT"|"GET"|"DELETE",opts:{bytes?:Uint8Array<ArrayBuffer>;mime?:string;range?:string}={}){
 const cfg=config();if(!cfg||!validMediaId(id))throw new Error("Storage unavailable");
 const client=new AwsClient({accessKeyId:cfg.accessKeyId,secretAccessKey:cfg.secretAccessKey,region:cfg.region,service:"s3",retries:0});
 const url=new URL("/private-media/dm/"+id,cfg.url);
 const headers=new Headers();
 if(opts.mime)headers.set("Content-Type",opts.mime);
 if(opts.range)headers.set("Range",opts.range);
 return client.fetch(url.toString(),{method,headers,...(opts.bytes?{body:opts.bytes}:{}),redirect:"error",signal:AbortSignal.timeout(20000)});
}
