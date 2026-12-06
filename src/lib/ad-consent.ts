import {useSyncExternalStore} from "react";
export type AdConsent="accepted"|"declined"|"unset";
const KEY="deepsocial-ad-consent-v1";
const EVENT="deepsocial-ad-consent-change";
function read():AdConsent{try{const v=localStorage.getItem(KEY);return v==="accepted"||v==="declined"?v:"unset";}catch{return "unset";}}
function listen(fn:()=>void){window.addEventListener(EVENT,fn);window.addEventListener("storage",fn);return()=>{window.removeEventListener(EVENT,fn);window.removeEventListener("storage",fn);};}
export function setAdConsent(value:Exclude<AdConsent,"unset">){try{localStorage.setItem(KEY,value);}catch{}window.dispatchEvent(new Event(EVENT));}
export function useAdConsent(){return useSyncExternalStore(listen,read,()=>"unset" as AdConsent);}
