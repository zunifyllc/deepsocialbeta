import type {ReactNode} from "react";
import {Link,useLocation} from "@tanstack/react-router";
import {Bookmark,Clock,List,Settings,Palette,ShieldOff,ShieldCheck,LogOut,HelpCircle,Users,User,Bell,Feather} from "lucide-react";
import {useQuery} from "@tanstack/react-query";
import {useAuth} from "@/hooks/use-auth";
import {getMyAdminStatus} from "@/lib/admin.functions";
import {DropdownMenu,DropdownMenuContent,DropdownMenuItem,DropdownMenuLabel,DropdownMenuSeparator,DropdownMenuTrigger} from "@/components/ui/dropdown-menu";

const secondary=[
 {icon:Bookmark,label:"Bookmarks",to:"/bookmarks"},
 {icon:Clock,label:"Scheduled posts",to:"/scheduled-posts"},
 {icon:List,label:"Lists",to:"/lists"},
 {icon:Settings,label:"Account settings",to:"/settings/profile"},
 {icon:Palette,label:"Display",to:"/settings/display"},
 {icon:ShieldOff,label:"Privacy",to:"/settings/privacy"},
 {icon:Bell,label:"Notification settings",to:"/settings/notifications"},
 {icon:HelpCircle,label:"Help Center",to:"/help"},
 {icon:HelpCircle,label:"Support tickets",to:"/contact"},
] as const;
export function isMoreRoute(path:string){
 return secondary.some(item=>path===item.to||path.startsWith(item.to+"/"))||path==="/admin";
}
export function MoreMenu({children,mobile=false}:{children:ReactNode;mobile?:boolean}){
 const {user,profile,signOut}=useAuth();
 const location=useLocation();
 const {data:admin}=useQuery({queryKey:["admin-status",user?.id],queryFn:()=>getMyAdminStatus({}),enabled:!!user});
 if(!user)return null;
 return <DropdownMenu modal={false}>
 <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
 <DropdownMenuContent side={mobile?"top":"right"} align={mobile?"end":"start"} sideOffset={8} collisionPadding={12} className="z-[60] w-64 max-w-[calc(100vw-24px)] rounded-lg p-2 [scrollbar-width:thin]">
 <DropdownMenuLabel className="truncate">{profile?.display_name??profile?.username??"Your account"}</DropdownMenuLabel>
 {mobile&&<>
 <DropdownMenuItem asChild><Link to="/home" hash="compose"><Feather/>Create post</Link></DropdownMenuItem>
 <DropdownMenuItem asChild><Link to="/search" search={{q:"",tab:"people",page:0}}><Users/>Find people</Link></DropdownMenuItem>
 {profile&&<DropdownMenuItem asChild><Link to="/$username" params={{username:profile.username}}><User/>Profile</Link></DropdownMenuItem>}
 <DropdownMenuSeparator/></>}
 <DropdownMenuLabel className="text-xs text-muted-foreground">Your activity</DropdownMenuLabel>
 {secondary.slice(0,3).map(item=><DropdownMenuItem key={item.to} asChild className={location.pathname===item.to||location.pathname.startsWith(item.to+"/")?"bg-accent font-semibold":""}><Link to={item.to}><item.icon/>{item.label}</Link></DropdownMenuItem>)}
 <DropdownMenuSeparator/><DropdownMenuLabel className="text-xs text-muted-foreground">Settings & support</DropdownMenuLabel>
 {secondary.slice(3).map(item=><DropdownMenuItem key={item.to} asChild className={location.pathname===item.to?"bg-accent font-semibold":""}><Link to={item.to}><item.icon/>{item.label}</Link></DropdownMenuItem>)}
 <DropdownMenuItem asChild><Link to="/settings/profile" hash="account-security"><ShieldCheck/>Account security</Link></DropdownMenuItem>
 {admin?.isAdmin&&<DropdownMenuItem asChild><Link to="/admin"><ShieldCheck/>Admin dashboard</Link></DropdownMenuItem>}
 <DropdownMenuSeparator/><DropdownMenuItem className="text-destructive" onSelect={()=>void signOut()}><LogOut/>Sign out</DropdownMenuItem>
 </DropdownMenuContent></DropdownMenu>;
}
