import { useEffect, useRef,useState,useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { format } from "date-fns";
import {formatDistanceToNowStrict} from "date-fns";
import {MessageActions} from "@/components/messages/message-actions";
import {ResilientImage} from "@/components/ui/resilient-image";
import {getDeletedMessageIds} from "@/lib/message-safety.functions";
import { ArrowLeft } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import {PrivateAttachmentButton,PrivateMessageAttachment} from "@/components/messages/private-attachment";
import { MessageComposer } from "@/components/messages/message-composer";
import { useAuth } from "@/hooks/use-auth";
import {Button} from "@/components/ui/button";
import {toast} from "sonner";
import { getConversation, getMessages, sendMessage,respondMessageRequest,markMessagesRead, type Message } from "@/lib/messages.functions";

const messagesQueryOptions = (conversationId: string,userId:string|undefined) => ({
  queryKey: ["messages",userId, conversationId],
  queryFn: () => getMessages({ data: { conversationId } }),
  // DMs are stored in Neon, not the old Supabase realtime stream.
  refetchInterval: 5_000,
  refetchIntervalInBackground: false,
});

const conversationQueryOptions = (conversationId: string,userId:string|undefined) => ({
  queryKey: ["conversation",userId, conversationId],
  refetchInterval:5000,
  queryFn: () => getConversation({ data: { conversationId } }),
});

export const Route = createFileRoute("/_authenticated/messages/$conversationId")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Conversation / DeepSocial" },
      { name: "description", content: "A private one-on-one conversation on DeepSocial." },
      { property: "og:title", content: "Conversation / DeepSocial" },
      { property: "og:description", content: "A private one-on-one conversation on DeepSocial." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ConversationPage,
  errorComponent: () => (
    <AppShell hideRightSidebar>
      <div role="alert" className="p-8 text-center text-muted-foreground">
        Conversation unavailable.
      </div>
    </AppShell>
  ),
  notFoundComponent: () => (
    <AppShell hideRightSidebar>
      <div className="p-8 text-center text-muted-foreground">Conversation not found.</div>
    </AppShell>
  ),
});

function ConversationPage() {
  const {conversationId}=Route.useParams();
  const {user}=useAuth();
  return <ConversationThread key={`${user?.id??"guest"}:${conversationId}`} conversationId={conversationId}/>;
}

function ConversationThread({conversationId}:{conversationId:string}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const send = useServerFn(sendMessage);
  const respond=useServerFn(respondMessageRequest);
  const [responding,setResponding]=useState(false);
  const scrollRef=useRef<HTMLDivElement>(null);
  const [archive,setArchive]=useState<Message[]>([]);
  const [deleted,setDeleted]=useState<Set<string>>(()=>new Set());
  const loadedIds=useRef<string[]>([]);
  const checkDeleted=useServerFn(getDeletedMessageIds);
  const [loadingOlder,setLoadingOlder]=useState(false);
  const [historyEnd,setHistoryEnd]=useState(false);
  const loadingRef=useRef(false);
  const preserveScroll=useRef<{height:number;top:number}|null>(null);
  const atBottom=useRef(true);
  const older=useServerFn(getMessages);
  const mark=useServerFn(markMessagesRead);
  const pendingRead=useRef(new Set<string>());

  const { data: conversation } = useSuspenseQuery(conversationQueryOptions(conversationId,user?.id));
  const { data: latest } = useSuspenseQuery(messagesQueryOptions(conversationId,user?.id));
  const messages=useMemo(()=>{const map=new Map(archive.map(m=>[m.id,m]));for(const m of latest)map.set(m.id,m);return [...map.values()].map(m=>deleted.has(m.id)?{...m,content:"Message deleted",deleted_at:m.deleted_at??"deleted"}:m).sort((a,b)=>(a.history_key??a.created_at).localeCompare(b.history_key??b.created_at)||a.id.localeCompare(b.id));},[archive,latest,deleted]);
  useEffect(()=>{setArchive(prev=>{const map=new Map(prev.map(m=>[m.id,m]));for(const m of latest)map.set(m.id,m);return [...map.values()];});},[latest]);
  useEffect(()=>{loadedIds.current=messages.filter(m=>!m.deleted_at).map(m=>m.id);},[messages]);
  useEffect(()=>{if(!user?.id)return;let alive=true,busy=false;const sync=async()=>{if(busy||document.visibilityState!=="visible")return;busy=true;try{const ids=loadedIds.current;const found:string[]=[];for(let i=0;i<ids.length&&alive;i+=100){found.push(...await checkDeleted({data:{conversationId,ids:ids.slice(i,i+100)}}));}if(alive&&found.length)setDeleted(prev=>new Set([...prev,...found]));}catch{}finally{busy=false;}};const timer=window.setInterval(()=>void sync(),10000);window.addEventListener("focus",sync);return()=>{alive=false;window.clearInterval(timer);window.removeEventListener("focus",sync);};},[user?.id,conversationId,checkDeleted]);
  const onDeleted=(id:string)=>{setDeleted(prev=>new Set([...prev,id]));void queryClient.invalidateQueries({queryKey:["messages",user?.id,conversationId]});void queryClient.invalidateQueries({queryKey:["conversations"]});void queryClient.invalidateQueries({queryKey:["navigation-unread"]});};
  const loadOlder=async()=>{const first=messages[0];if(!first||loadingRef.current||historyEnd)return;loadingRef.current=true;setLoadingOlder(true);try{const rows=await older({data:{conversationId,beforeId:first.id}});const el=scrollRef.current;if(el)preserveScroll.current={height:el.scrollHeight,top:el.scrollTop};setArchive(prev=>[...rows,...prev]);if(rows.length<50)setHistoryEnd(true);}catch{toast.error("Could not load older messages.");}finally{loadingRef.current=false;setLoadingOlder(false);}};

  useEffect(()=>{
    const el=scrollRef.current;
    if(!el)return;
    const previous=preserveScroll.current;
    if(previous){el.scrollTop=previous.top+el.scrollHeight-previous.height;preserveScroll.current=null;}
    else if(atBottom.current)el.scrollTop=el.scrollHeight;
  },[messages.length]);
  useEffect(()=>{
    const root=scrollRef.current;
    if(!root||!user||conversation.blocked||!["accepted","pending"].includes(conversation.request_state))return;
    let active=true;
    const visible=new Set<string>();
    const flush=()=>{
      if(!active||document.visibilityState!=="visible"||!document.hasFocus())return;
      const ids=[...visible].filter(id=>!pendingRead.current.has(id)).slice(0,100);
      if(!ids.length)return;
      for(const id of ids)pendingRead.current.add(id);
      void mark({data:{conversationId,messageIds:ids}}).then(result=>{
        if(!active)return;
        if(result.changed>0){
          const now=new Date().toISOString();
          setArchive(prev=>prev.map(m=>ids.includes(m.id)?{...m,read_at:m.read_at??now}:m));
          void queryClient.invalidateQueries({queryKey:["messages",user.id,conversationId]});
          void queryClient.invalidateQueries({queryKey:["navigation-unread"]});
          void queryClient.invalidateQueries({queryKey:["conversations"]});
        }
        for(const id of ids)visible.delete(id);
      }).catch(()=>{}).finally(()=>{for(const id of ids)pendingRead.current.delete(id);});
    };
    const observer=new IntersectionObserver(entries=>{for(const e of entries){const id=(e.target as HTMLElement).dataset["unreadMessage"];if(id){if(e.isIntersecting)visible.add(id);else visible.delete(id);}}flush();},{root,threshold:0.15});
    root.querySelectorAll("[data-unread-message]").forEach(node=>observer.observe(node));
    window.addEventListener("focus",flush);
    document.addEventListener("visibilitychange",flush);
    const timer=window.setInterval(flush,5000);
    return()=>{active=false;observer.disconnect();window.removeEventListener("focus",flush);document.removeEventListener("visibilitychange",flush);window.clearInterval(timer);};
  },[messages,user,conversationId,conversation.blocked,conversation.request_state,mark,queryClient]);

  const handleSend = async (content: string) => {
    if(!conversation.can_send)throw new Error("Messaging unavailable");
    const message = await send({ data: { conversationId, content } });
    atBottom.current=true;
    queryClient.setQueryData<Message[]>(["messages",user?.id, conversationId], (prev) => {
      const list = prev ?? [];
      if (list.some((item) => item.id === message.id)) return list;
      return [...list, message];
    });
    void queryClient.invalidateQueries({ queryKey: ["conversations"] });
    await queryClient.invalidateQueries({queryKey:["conversation",user?.id,conversationId]});
  };

  const other = conversation.other;
  const incoming=conversation.request_state==="pending"&&conversation.requested_by!==user?.id;
  const decide=async(accept:boolean)=>{setResponding(true);try{await respond({data:{conversationId,accept}});await queryClient.invalidateQueries({queryKey:["conversation",user?.id,conversationId]});void queryClient.invalidateQueries({queryKey:["conversations"]});toast.success(accept?"Request accepted.":"Request declined.");}catch{toast.error("Could not update request.");}finally{setResponding(false);}};

  return (
    <AppShell hideRightSidebar>
      <div className="flex min-h-[420px] h-[calc(100dvh-8rem)] flex-col md:h-[calc(100dvh-4rem)]">
        <div className="flex items-center gap-3 border-b border-border bg-background/80 px-4 py-3 backdrop-blur-md">
          <Link to="/messages" className="rounded-full p-2 transition-colors hover:bg-accent">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full bg-muted">
            {other?.avatar_url ? (
              <ResilientImage src={other.avatar_url} alt={other.display_name ?? other.username}/>
            ) : (
              <div className="flex h-full w-full items-center justify-center text-sm font-bold text-muted-foreground">
                {(other?.display_name ?? other?.username ?? "?").charAt(0).toUpperCase()}
              </div>
            )}
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold leading-tight">
              {other?.display_name ?? other?.username ?? "Unknown"}
            </h1>
            {other && (
              <Link to="/$username" params={{ username: other.username }} className="text-sm text-muted-foreground hover:underline">
                @{other.username}
              </Link>
            )}
            {!conversation.blocked&&conversation.last_active_at&&<p className="text-xs text-muted-foreground">{Date.now()-new Date(conversation.last_active_at).getTime()<180000?"Online recently":`Last active ${formatDistanceToNowStrict(new Date(conversation.last_active_at),{addSuffix:true})}`}</p>}
          </div>
        </div>

        <div ref={scrollRef} onScroll={()=>{const el=scrollRef.current;if(el)atBottom.current=el.scrollHeight-el.scrollTop-el.clientHeight<120;}} className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          {!historyEnd&&(latest.length>=50||archive.length>latest.length)&&messages.length>0&&<div className="mb-4 text-center"><Button variant="outline" size="sm" disabled={loadingOlder} onClick={()=>void loadOlder()}>{loadingOlder?"Loading…":"Load older messages"}</Button></div>}
          {messages.length === 0 && (
            <p className="py-10 text-center text-muted-foreground">
              No messages yet — say hello.
            </p>
          )}
          <div className="flex flex-col gap-2">
            {messages.map((message) => {
              const isMine = message.sender_id === user?.id;
              return (
                <div
                  key={message.id}
                  data-testid="message-bubble"
                  data-unread-message={!isMine&&!message.read_at&&!message.deleted_at?message.id:undefined}
                  className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[75%] whitespace-pre-wrap break-words rounded-lg px-4 py-2 text-[15px] ${
                      isMine ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"
                    }`}
                  >
                    {message.deleted_at?<span className="italic opacity-80">Message deleted</span>:message.content}
                    {!message.deleted_at&&!conversation.blocked&&message.attachment&&<PrivateMessageAttachment key={message.attachment.id} {...message.attachment}/>}
                  </div>
                  <span className="mt-1 text-xs text-muted-foreground">
                    {format(new Date(message.created_at), "MMM d, h:mm a")}{isMine&&!message.deleted_at&&conversation.request_state==="accepted"&&<span className="ml-2 font-medium">{message.read_at?"Seen":"Sent"}</span>}
                  </span>
                  {!message.deleted_at&&!!user&&<MessageActions messageId={message.id} own={isMine} onDeleted={()=>onDeleted(message.id)}/>}
                </div>
              );
            })}
          </div>

        </div>

        {conversation.blocked?<p className="border-t p-4 text-center text-sm text-muted-foreground">Messaging unavailable.</p>:conversation.request_state==="declined"?<p className="border-t p-4 text-center text-sm text-muted-foreground">This request is closed.</p>:conversation.request_state==="pending"?<div className="space-y-3 border-t p-4 text-center"><p className="text-sm text-muted-foreground">{incoming?"Accept to start chatting, or decline this request.":"Message request sent. You can send more messages after they accept."}</p>{incoming&&<div className="flex justify-center gap-2"><Button variant="outline" disabled={responding} onClick={()=>void decide(false)}>Decline</Button><Button disabled={responding} onClick={()=>void decide(true)}>Accept request</Button></div>}</div>:<>{conversation.request_state==="draft"&&!conversation.mutual&&<p className="border-t px-4 py-2 text-sm text-muted-foreground">Your first message will be sent as a request. Wait for acceptance before sending more.</p>}{conversation.can_send?<>{conversation.request_state==="accepted"&&<PrivateAttachmentButton key={conversationId} conversationId={conversationId} onSent={()=>{atBottom.current=true;void queryClient.invalidateQueries({queryKey:["messages",user?.id,conversationId]});void queryClient.invalidateQueries({queryKey:["conversations"]});}}/>}<MessageComposer onSend={handleSend} disabled={!user}/></>:<p className="border-t p-4 text-center text-sm text-muted-foreground">This account is not accepting messages from you.</p>}</>}
      </div>
    </AppShell>
  );
}
