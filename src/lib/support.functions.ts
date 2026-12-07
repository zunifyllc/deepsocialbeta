import {createServerFn} from "@tanstack/react-start";
import {z} from "zod";
import {requireAuth} from "./auth-middleware";
const categories=z.enum(["account","technical","privacy","other"]);
const statuses=z.enum(["all","open","answered","closed"]);
const body=z.string().trim().min(1).max(2000);
export type Ticket={id:string;subject:string;category:string;status:"open"|"answered"|"closed";created_at:string;updated_at:string;owner_username:string|null};
export type TicketMessage={id:string;sender_role:"customer"|"support";body:string;created_at:string};
export const createSupportTicket=createServerFn({method:"POST"}).middleware([requireAuth]).validator(v=>z.object({subject:z.string().trim().min(3).max(120),category:categories,body}).parse(v)).handler(async({context,data})=>{
 const {one}=await import("./neon/core.server");const row=await one<{id:string}>("select public.create_support_ticket($1::uuid,$2,$3,$4) as id",[context.userId,data.subject,data.category,data.body]);if(!row)throw new Error("Ticket unavailable");return row;
});
export const listSupportTickets=createServerFn({method:"POST"}).middleware([requireAuth]).validator(v=>z.object({admin:z.boolean(),status:statuses,page:z.number().int().min(0).max(10000)}).parse(v)).handler(async({context,data})=>{
 const {q}=await import("./neon/core.server");if(data.admin&&!await (await import("./neon/features.server")).hasAdminRole(context.userId))throw new Response("Forbidden",{status:403});
 const rows=await q<Ticket>(`select t.id,t.subject,t.category,t.status,t.created_at,t.updated_at,case when $2::boolean then p.username else null end as owner_username from public.support_tickets t join public.profiles p on p.id=t.owner_id where (case when $2::boolean then exists(select 1 from public.user_roles where user_id=$1::uuid and role='admin') else t.owner_id=$1::uuid end) and ($3='all' or t.status=$3) order by t.updated_at desc,t.id desc limit 21 offset $4`,[context.userId,data.admin,data.status,data.page*20]);return {items:rows.slice(0,20),more:rows.length>20};
});
export const readSupportTicket=createServerFn({method:"POST"}).middleware([requireAuth]).validator(v=>z.object({id:z.string().uuid(),admin:z.boolean()}).parse(v)).handler(async({context,data})=>{
 const {one}=await import("./neon/core.server");const row=await one<Ticket&{messages:TicketMessage[]}>(`select t.id,t.subject,t.category,t.status,t.created_at,t.updated_at,case when $3::boolean then p.username else null end as owner_username,
 coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'sender_role',m.sender_role,'body',m.body,'created_at',m.created_at) order by m.created_at,m.id) from public.support_ticket_messages m where m.ticket_id=t.id),'[]'::jsonb) as messages
 from public.support_tickets t join public.profiles p on p.id=t.owner_id where t.id=$1::uuid and (case when $3::boolean then exists(select 1 from public.user_roles where user_id=$2::uuid and role='admin') else t.owner_id=$2::uuid end)`,[data.id,context.userId,data.admin]);if(!row)throw new Response("Ticket unavailable",{status:404});return row;
});
export const replySupportTicket=createServerFn({method:"POST"}).middleware([requireAuth]).validator(v=>z.object({id:z.string().uuid(),admin:z.boolean(),body}).parse(v)).handler(async({context,data})=>{
 const {one}=await import("./neon/core.server");const row=await one<{id:string}>("select public.reply_support_ticket($1::uuid,$2::uuid,$3,$4) as id",[context.userId,data.id,data.body,data.admin]);if(!row)throw new Error("Ticket unavailable");return row;
});
export const closeSupportTicket=createServerFn({method:"POST"}).middleware([requireAuth]).validator(v=>z.object({id:z.string().uuid(),admin:z.boolean()}).parse(v)).handler(async({context,data})=>{
 const {one}=await import("./neon/core.server");return {closed:(await one<{closed:boolean}>("select public.close_support_ticket($1::uuid,$2::uuid,$3) as closed",[context.userId,data.id,data.admin]))?.closed===true};
});
