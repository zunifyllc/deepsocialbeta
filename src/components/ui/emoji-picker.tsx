import {useState} from "react";
import {Smile} from "lucide-react";
import {Popover,PopoverContent,PopoverTrigger} from "@/components/ui/popover";
const emoji=["😀","😂","🥰","😍","😊","😎","🤔","😮","😢","😠","👍","👎","❤️","💙","🔥","🎉","👏","🙏","💯","✨","🌟","💪","🤝","👋"];
export function EmojiPicker({onChoose,disabled=false}:{onChoose:(emoji:string)=>void;disabled?:boolean}){
 const [open,setOpen]=useState(false);
 return <Popover open={open} onOpenChange={setOpen}><PopoverTrigger asChild><button type="button" aria-label="Insert emoji" title="Insert emoji" disabled={disabled} className="shrink-0 rounded-md p-2 text-primary hover:bg-primary/10 disabled:opacity-50"><Smile className="h-5 w-5"/></button></PopoverTrigger><PopoverContent align="start" className="w-64 p-2"><p className="p-1 text-sm font-semibold">Emoji</p><div className="grid grid-cols-6 gap-1">{emoji.map(e=><button type="button" disabled={disabled} key={e} aria-label={"Insert "+e} className="rounded-md p-1 text-xl hover:bg-accent" onClick={()=>{onChoose(e);setOpen(false);}}>{e}</button>)}</div></PopoverContent></Popover>;
}
