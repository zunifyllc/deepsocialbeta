import {Link,useLocation} from "@tanstack/react-router";
import {Home,Search,Bell,Mail,Ellipsis} from "lucide-react";
import {useAuth} from "@/hooks/use-auth";
import {useNavigationUnread} from "@/hooks/use-navigation-unread";
import {NavUnread} from "./nav-unread";
import {MoreMenu,isMoreRoute} from "./more-menu";
const items=[{icon:Home,label:"Home",to:"/home"},{icon:Search,label:"Explore",to:"/explore"},{icon:Bell,label:"Notifications",to:"/notifications"},{icon:Mail,label:"Messages",to:"/messages"}] as const;
const cls=(active:boolean)=>`flex min-h-11 min-w-11 items-center justify-center rounded-md p-2 transition-colors hover:bg-accent ${active?"font-bold text-foreground":"text-muted-foreground"}`;
export function MobileNav(){
 const {user,profile}=useAuth(),location=useLocation();
 const unread=useNavigationUnread();
 if(!user)return null;
 return <nav aria-label="Mobile navigation" className="fixed bottom-0 left-0 z-50 flex w-full items-center justify-around border-t border-border bg-background/95 px-2 pt-1 pb-[max(4px,env(safe-area-inset-bottom))] backdrop-blur-md md:hidden">
 {items.map(item=><Link key={item.to} to={item.to} className={cls(location.pathname===item.to||location.pathname.startsWith(item.to+"/"))} aria-label={item.label}><span className="relative"><item.icon className="h-6 w-6"/><NavUnread count={item.to==="/messages"?unread?.messages:item.to==="/notifications"?unread?.notifications:0} label={item.label}/></span></Link>)}
 <MoreMenu mobile><button type="button" aria-label="More" className={cls(isMoreRoute(location.pathname)||location.pathname==="/search"||location.pathname==="/"+profile?.username)}><Ellipsis className="h-6 w-6"/></button></MoreMenu>
 </nav>;
}
