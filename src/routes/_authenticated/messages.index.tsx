import {ResilientImage} from "@/components/ui/resilient-image";
import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { formatDistanceToNowStrict } from "date-fns";
import { Mail,Plus } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import {useAuth} from "@/hooks/use-auth";
import {Button} from "@/components/ui/button";
import {NewMessageDialog} from "@/components/messages/new-message-dialog";
import { getConversations } from "@/lib/messages.functions";

const conversationsQueryOptions = (userId:string|undefined) => ({
  queryKey: ["conversations",userId],
  queryFn: () => getConversations(),
  // Keep inbox previews current while messages are saved in Neon.
  refetchInterval: 10_000,
  refetchIntervalInBackground: false,
});

export const Route = createFileRoute("/_authenticated/messages/")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Messages / DeepSocial" },
      { name: "description", content: "Your private direct message conversations on DeepSocial." },
      { property: "og:title", content: "Messages / DeepSocial" },
      { property: "og:description", content: "Your private direct message conversations on DeepSocial." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MessagesInbox,
  errorComponent: () => (
    <AppShell hideRightSidebar>
      <div role="alert" className="p-8 text-center text-muted-foreground">
        Could not load messages. Please refresh and try again.
      </div>
    </AppShell>
  ),
  notFoundComponent: () => (
    <AppShell hideRightSidebar>
      <div className="p-8 text-center text-muted-foreground">No conversations found.</div>
    </AppShell>
  ),
});

function MessagesInbox() {
  const {user}=useAuth();
  const [tab,setTab]=useState<"inbox"|"requests">("inbox");
  const [open,setOpen]=useState(false);
  const {data:all}=useSuspenseQuery(conversationsQueryOptions(user?.id));
  const requests=all.filter(c=>c.request_state==="pending"&&c.requested_by!==user?.id);
  const conversations=tab==="requests"?requests:all.filter(c=>c.request_state!=="pending"||c.requested_by===user?.id);

  return (
    <AppShell hideRightSidebar>
      <div className="sticky top-0 z-10 border-b border-border bg-background/80 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center justify-between"><h1 className="text-xl font-bold">Messages</h1><Button size="icon" aria-label="New message" title="New message" onClick={()=>setOpen(true)}><Plus className="h-5 w-5"/></Button></div>
        <div className="mt-3 flex gap-2">{(["inbox","requests"] as const).map(t=><button key={t} aria-pressed={t===tab} onClick={()=>setTab(t)} className={`flex-1 rounded-md px-3 py-2 text-sm font-semibold ${t===tab?"bg-accent text-primary":"text-muted-foreground hover:bg-muted"}`}>{t==="inbox"?"Inbox":`Requests (${requests.length})`}</button>)}</div>
      </div>

      {open&&<NewMessageDialog onClose={()=>setOpen(false)}/>}
      {conversations.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-4 py-20 text-center text-muted-foreground">
          <Mail className="h-12 w-12" />
          <p className="mt-4 text-2xl font-bold text-foreground">{tab==="requests"?"No message requests":"Welcome to your inbox!"}</p>
          <p className="mt-2 max-w-sm">
            {tab==="requests"?"New messages from people you do not mutually follow appear here.":"Tap + to find someone and start a conversation."}
          </p>
        </div>
      ) : (
        <ul>
          {conversations.map((conversation) => (
            <li key={conversation.id}>
              <Link
                to="/messages/$conversationId"
                params={{ conversationId: conversation.id }}
                data-testid="conversation-item"
                className={`flex gap-3 border-b border-border px-4 py-3 transition-colors hover:bg-accent/40 ${conversation.unread_count>0?"bg-accent/40":""}`}
              >
                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full bg-muted">
                  {conversation.other?.avatar_url ? (
                    <ResilientImage
                      src={conversation.other.avatar_url}
                      alt={conversation.other.display_name ?? conversation.other.username}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center font-bold text-muted-foreground">
                      {(conversation.other?.display_name ?? conversation.other?.username ?? "?")
                        .charAt(0)
                        .toUpperCase()}
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    <span className="truncate font-bold">
                      {conversation.other?.display_name ?? conversation.other?.username ?? "Unknown"}
                    </span>
                    <span className="truncate text-muted-foreground">
                      @{conversation.other?.username ?? "unknown"}
                    </span>
                    {conversation.unread_count>0&&<span aria-label={`${conversation.unread_count} unread messages`} className="ml-auto rounded-md bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">{conversation.unread_count>99?"99+":conversation.unread_count}</span>}
                    {conversation.last_message && (
                      <span className="ml-auto shrink-0 text-sm text-muted-foreground">
                        {formatDistanceToNowStrict(new Date(conversation.last_message.created_at))}
                      </span>
                    )}
                  </div>
                  {conversation.request_state==="pending"&&<span className="text-xs font-medium text-primary">{tab==="requests"?"Message request":"Awaiting acceptance"}</span>}
                  <p className="truncate text-[15px] text-muted-foreground">
                    {conversation.request_state==="declined"?"Request closed":conversation.last_message?.content??"No messages yet"}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </AppShell>
  );
}
