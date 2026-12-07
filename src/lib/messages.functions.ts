import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAuth } from "@/lib/auth-middleware";

export interface MessageParticipant {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  is_verified?: boolean;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  created_at: string;
  sender?: MessageParticipant | null;
  read_at?: string | null;
  deleted_at?:string|null;
  history_key?: string;
  attachment?:{id:string;mime:string}|null;
}

export type RequestState = 'draft'|'pending'|'accepted'|'declined';
export interface ConversationSummary {
  unread_count:number;
  request_state: RequestState;
  requested_by: string|null;
  id: string;
  created_at: string;
  updated_at: string;
  other: MessageParticipant | null;
  last_message: { id: string; content: string; created_at: string; sender_id: string } | null;
}

const PARTICIPANT_FIELDS = "id, username, display_name, avatar_url, is_verified";

export const startConversation = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input) => z.object({ userId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await (await import("./neon/safety.server")).consumeSocialQuota(context.userId,"conversation");
    const W = await import("./neon/writes.server");
    if (data.userId === context.userId) throw new Error("You cannot message yourself");
    await W.ensureActor(context.userId);
    // Blocked users cannot start or re-open conversations in either direction.
    const { assertNotBlocked } = await import("./privacy-helpers.server");
    await assertNotBlocked(context.userId, data.userId);
    return { conversationId: await W.getOrCreateConversation(context.userId, data.userId) };
  });

export const sendMessage = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input) =>
    z
      .object({
        conversationId: z.string().uuid(),
        content: z.string().trim().min(1).max(2000),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await (await import("./neon/safety.server")).consumeSocialQuota(context.userId,"message");
    const [{ getConversationFor }, { assertNotBlocked }, W] = await Promise.all([
      import("./neon/features.server"),
      import("./privacy-helpers.server"),
      import("./neon/writes.server"),
    ]);
    // A valid session and membership are necessary but not sufficient:
    // a newly added block must also stop messages to an EXISTING conversation.
    const conversation = await getConversationFor(context.userId, data.conversationId);
    const otherId = conversation?.other?.["id"];
    if (typeof otherId !== "string") throw new Error("Conversation not found");
    await assertNotBlocked(context.userId, otherId);
    return (await W.sendMessage(context.userId, data.conversationId, data.content)) as unknown as Message;
  });

export const getConversations = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    const { listConversations } = await import("./neon/features.server");
    return (await listConversations(context.userId)) as unknown as ConversationSummary[];
  });

export const getConversation = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .validator((input) => z.object({ conversationId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { getConversationFor } = await import("./neon/features.server");
    const conversation = await getConversationFor(context.userId, data.conversationId);
    if (!conversation) throw new Error("Conversation not found");
    return { id: conversation.id, request_state:conversation.request_state,requested_by:conversation.requested_by,mutual:conversation.mutual,blocked:conversation.blocked,can_send:conversation.can_send,last_active_at:conversation.last_active_at, other: (conversation.other as unknown as MessageParticipant | null) ?? null };
  });

export const getMessages = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .validator((input) => z.object({ conversationId: z.string().uuid(), beforeId:z.string().uuid().optional() }).parse(input))
  .handler(async ({ data, context }) => {
    const { listMessages } = await import("./neon/features.server");
    return (await listMessages(context.userId, data.conversationId,data.beforeId)) as unknown as Message[];
  });

export const respondMessageRequest=createServerFn({method:"POST"}).middleware([requireAuth])
 .validator(input=>z.object({conversationId:z.string().uuid(),accept:z.boolean()}).parse(input))
 .handler(async({data,context})=>{
 const {one}=await import("./neon/core.server");
 return one<{state:RequestState}>("select public.respond_message_request($1::uuid,$2::uuid,$3::boolean) as state",[data.conversationId,context.userId,data.accept]);
 });
export const searchMessagePeople=createServerFn({method:"POST"}).middleware([requireAuth])
 .validator(input=>z.object({query:z.string().trim().max(100).default("")}).parse(input??{}))
 .handler(async({data,context})=>{
 const {q}=await import("./neon/core.server");
 const term=data.query.replace(/^@/,"").trim();
 return q<MessageParticipant&{mutual:boolean}>(`select p.id,p.username,p.display_name,p.avatar_url,p.is_verified,
 exists(select 1 from public.follows f where f.follower_id=$1::uuid and f.following_id=p.id) and exists(select 1 from public.follows f where f.follower_id=p.id and f.following_id=$1::uuid) as mutual
 from public.profiles p where p.id<>$1::uuid
 and not exists(select 1 from public.blocked_users b where (b.blocked_by=$1::uuid and b.blocked_user_id=p.id) or (b.blocked_by=p.id and b.blocked_user_id=$1::uuid))
 and not exists(select 1 from public.muted_users m where m.muted_by=$1::uuid and m.muted_user_id=p.id)
 and public.can_receive_dm($1::uuid,p.id)
 and (($2<>'' and (strpos(lower(p.username),lower($2))>0 or strpos(lower(coalesce(p.display_name,'')),lower($2))>0)) or ($2='' and exists(select 1 from public.follows f where f.follower_id=$1::uuid and f.following_id=p.id)))
 order by (lower(p.username)=lower($2)) desc,mutual desc,p.username,p.id limit 30`,[context.userId,term]);
 });

export const markMessagesRead=createServerFn({method:"POST"}).middleware([requireAuth])
 .validator(input=>z.object({conversationId:z.string().uuid(),messageIds:z.array(z.string().uuid()).min(1).max(100)}).parse(input))
 .handler(async({data,context})=>{
 const {one}=await import("./neon/core.server");
 return await one<{changed:number}>("select public.mark_message_batch_read($1::uuid,$2::uuid,$3::uuid[]) as changed",[data.conversationId,context.userId,data.messageIds])??{changed:0};
 });
