import { useEffect, useRef,useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { format } from "date-fns";
import { ArrowLeft } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { MessageComposer } from "@/components/messages/message-composer";
import { useAuth } from "@/hooks/use-auth";
import {Button} from "@/components/ui/button";
import {toast} from "sonner";
import { getConversation, getMessages, sendMessage,respondMessageRequest, type Message } from "@/lib/messages.functions";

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
  const { conversationId } = Route.useParams();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const send = useServerFn(sendMessage);
  const respond=useServerFn(respondMessageRequest);
  const [responding,setResponding]=useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const { data: conversation } = useSuspenseQuery(conversationQueryOptions(conversationId,user?.id));
  const { data: messages } = useSuspenseQuery(messagesQueryOptions(conversationId,user?.id));

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  const handleSend = async (content: string) => {
    const message = await send({ data: { conversationId, content } });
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
              <img src={other.avatar_url} alt={other.display_name ?? other.username} className="h-full w-full object-cover" />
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
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4">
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
                  className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[75%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2 text-[15px] ${
                      isMine ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"
                    }`}
                  >
                    {message.content}
                  </div>
                  <span className="mt-1 text-xs text-muted-foreground">
                    {format(new Date(message.created_at), "MMM d, h:mm a")}
                  </span>
                </div>
              );
            })}
          </div>
          <div ref={bottomRef} />
        </div>

        {conversation.blocked?<p className="border-t p-4 text-center text-sm text-muted-foreground">Messaging unavailable.</p>:conversation.request_state==="declined"?<p className="border-t p-4 text-center text-sm text-muted-foreground">This request is closed.</p>:conversation.request_state==="pending"?<div className="space-y-3 border-t p-4 text-center"><p className="text-sm text-muted-foreground">{incoming?"Accept to start chatting, or decline this request.":"Message request sent. You can send more messages after they accept."}</p>{incoming&&<div className="flex justify-center gap-2"><Button variant="outline" disabled={responding} onClick={()=>void decide(false)}>Decline</Button><Button disabled={responding} onClick={()=>void decide(true)}>Accept request</Button></div>}</div>:<>{conversation.request_state==="draft"&&!conversation.mutual&&<p className="border-t px-4 py-2 text-sm text-muted-foreground">Your first message will be sent as a request. Wait for acceptance before sending more.</p>}<MessageComposer onSend={handleSend} disabled={!user}/></>}
      </div>
    </AppShell>
  );
}
