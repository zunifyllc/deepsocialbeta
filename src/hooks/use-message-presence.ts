import {useEffect} from "react";
import {useAuth} from "@/hooks/use-auth";
import {heartbeatMessagePresence} from "@/lib/message-safety.functions";
export function useMessagePresence(){
 const {user}=useAuth(),id=user?.id;
 useEffect(()=>{if(!id)return;const beat=()=>{if(document.visibilityState==="visible"&&document.hasFocus())void heartbeatMessagePresence().catch(()=>{});};beat();const timer=window.setInterval(beat,60000);window.addEventListener("focus",beat);document.addEventListener("visibilitychange",beat);return()=>{window.clearInterval(timer);window.removeEventListener("focus",beat);document.removeEventListener("visibilitychange",beat);};},[id]);
}