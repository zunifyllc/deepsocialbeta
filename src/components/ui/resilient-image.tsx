import {useEffect,useState,type ReactNode} from "react";

type Props={src:string|null|undefined;alt:string;className?:string;fallback?:ReactNode;loading?:"eager"|"lazy"};
// Reset the error state whenever the actual image URL changes.
export function ResilientImage(props:Props){
 return <ImageAttempt key={props.src??""} {...props}/>;
}
function ImageAttempt({src,alt,className,fallback,loading="eager"}:Props){
 const [attempt,setAttempt]=useState(0),[failed,setFailed]=useState(false);
 useEffect(()=>{if(!failed||attempt!==0)return;const t=window.setTimeout(()=>{setAttempt(1);setFailed(false);},1000);return()=>window.clearTimeout(t);},[failed,attempt]);
 if(!src||failed)return <>{fallback??<span role={alt?"img":undefined} aria-label={alt||undefined} className="flex h-full w-full items-center justify-center bg-muted text-xs font-semibold text-muted-foreground">{alt?alt.charAt(0).toUpperCase():""}</span>}</>;
 // Only public UploadThing URLs may get a cache-busting query on the retry.
 let url=src;
 if(attempt){try{const parsed=new URL(src);if(parsed.protocol==="https:"&&(parsed.hostname==="utfs.io"||parsed.hostname.endsWith(".ufs.sh"))&&!parsed.search){parsed.searchParams.set("ds_retry","1");url=parsed.toString();}}catch{}}
 return <img key={attempt} src={url} alt={alt} className={className??"h-full w-full object-cover"} loading={loading} decoding="async" onError={()=>setFailed(true)}/>;
}
