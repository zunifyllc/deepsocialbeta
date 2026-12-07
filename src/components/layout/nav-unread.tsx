export function NavUnread({count,label}:{count:number|undefined;label:string}){
 if(!count||count<1)return null;
 return <span aria-label={`${count} unread ${label}`} className="absolute -right-2 -top-2 min-w-5 rounded-md border border-background bg-primary px-1 text-center text-[10px] font-bold leading-4 text-primary-foreground">{count>99?"99+":count}</span>;
}
