import {usePlatformSettings} from "@/hooks/use-platform-settings";
import {ResilientImage} from "@/components/ui/resilient-image";
import {Link,useLocation} from "@tanstack/react-router";
import {Home,Search,Bell,Mail,User,Feather,Waves,Users,Ellipsis} from "lucide-react";
import {Button} from "@/components/ui/button";
import {useAuth} from "@/hooks/use-auth";
import {useNavigationUnread} from "@/hooks/use-navigation-unread";
import {NavUnread} from "./nav-unread";
import {MoreMenu,isMoreRoute} from "./more-menu";

const primary=[
 {icon:Home,label:"Home",to:"/home"},
 {icon:Search,label:"Explore",to:"/explore"},
 {icon:Users,label:"Find people",to:"/search"},
 {icon:Bell,label:"Notifications",to:"/notifications"},
 {icon:Mail,label:"Messages",to:"/messages"},
] as const;
const itemClass=(active:boolean)=>`flex min-h-10 shrink-0 items-center justify-center gap-3 rounded-lg px-3 py-2 text-[15px] transition-colors hover:bg-accent lg:justify-start ${active?"bg-accent font-semibold text-accent-foreground":"font-medium text-muted-foreground hover:text-foreground"}`;
export function Sidebar(){
 const {user,profile}=useAuth(),location=useLocation();
 const unread=useNavigationUnread();
 const settings=usePlatformSettings();
 if(!user)return null;
 const path=location.pathname;
 const active=(to:string)=>path===to||path.startsWith(to+"/");
 return <div data-testid="desktop-sidebar" className="hidden h-full min-h-0 flex-col justify-between gap-2 overflow-y-auto overscroll-contain border-r border-border bg-background px-2 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:flex lg:px-3 lg:py-3">
 <nav aria-label="Primary navigation" className="flex shrink-0 flex-col gap-1">
 <Link to="/home" className="mb-1 flex items-center justify-center gap-3 rounded-lg p-2 transition-colors hover:bg-accent lg:justify-start" aria-label="DeepSocial home"><Waves className="h-8 w-8 shrink-0 text-primary"/><span className="hidden text-xl font-bold tracking-tight lg:inline truncate">{settings.display_name}</span></Link>
 {primary.map(item=>{
 const label=<><span className="relative shrink-0"><item.icon className="h-6 w-6" aria-hidden="true"/><NavUnread count={item.to==="/messages"?unread?.messages:item.to==="/notifications"?unread?.notifications:0} label={item.label}/></span><span className="hidden lg:inline">{item.label}</span></>;
 if(item.to==="/search")return <Link key={item.to} to="/search" search={{q:"",tab:"people",page:0}} className={itemClass(active(item.to))} aria-label={item.label} title={item.label}>{label}</Link>;
 return <Link key={item.to} to={item.to} className={itemClass(active(item.to))} aria-label={item.label} title={item.label}>{label}</Link>;
 })}
 {profile&&<Link to="/$username" params={{username:profile.username}} className={itemClass(active("/"+profile.username))} aria-label="Profile" title="Profile"><User className="h-6 w-6 shrink-0"/><span className="hidden lg:inline">Profile</span></Link>}
 <MoreMenu><button type="button" className={itemClass(isMoreRoute(path))} aria-label="More" title="More"><Ellipsis className="h-6 w-6 shrink-0"/><span className="hidden lg:inline">More</span></button></MoreMenu>
 <Button asChild className="mt-2 hidden h-10 w-full rounded-md text-base font-bold lg:flex"><Link to="/home" hash="compose">Post</Link></Button>
 <Button asChild size="icon" className="mx-auto mt-2 flex h-10 w-10 rounded-md lg:hidden"><Link to="/home" hash="compose" aria-label="Compose post"><Feather className="h-5 w-5"/></Link></Button>
 </nav>
 {profile&&<Link to="/$username" params={{username:profile.username}} className="flex shrink-0 items-center justify-center gap-2 rounded-lg p-2 transition-colors hover:bg-accent lg:justify-start" aria-label="Your profile">
 <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted">{profile.avatar_url?<ResilientImage src={profile.avatar_url} alt="" className="h-full w-full object-cover"/>:<span className="text-xs font-bold text-muted-foreground">{(profile.display_name??profile.username).charAt(0).toUpperCase()}</span>}</div>
 <div className="hidden min-w-0 flex-col text-left lg:flex"><span className="truncate text-sm font-bold">{profile.display_name??profile.username}</span><span className="truncate text-xs text-muted-foreground">@{profile.username}</span></div>
 </Link>}
 </div>;
}
