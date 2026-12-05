import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAuth } from "@/lib/auth-middleware";
import type { AdminUserRow } from "./admin-helpers";
export type { AdminUserRow } from "./admin-helpers";

export const getMyAdminStatus = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    const { hasAdminRole } = await import("./neon/features.server");
    return { isAdmin: await hasAdminRole(context.userId) };
  });

export const getAllUsers = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .validator((input) =>
    z
      .object({
        search: z.string().max(50).optional(),
        page: z.number().int().min(0).default(0),
        pageSize: z.number().int().min(1).max(50).default(25),
      })
      .parse(input ?? {}),
  )
  .handler(async ({ data, context }) => {
    const { hasAdminRole, listUsersNeon } = await import("./neon/features.server");
    if (!(await hasAdminRole(context.userId))) throw new Error("Admins only");
    return (await listUsersNeon(data)) as unknown as import("./admin-helpers").AdminUserRow[];
  });

export const verifyUser = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input) => z.object({ userId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { hasAdminRole } = await import("./neon/features.server");
    if (!(await hasAdminRole(context.userId))) throw new Error("Admins only");
    const W = await import("./neon/writes.server");
    return (await W.setVerified(data.userId, true)) as unknown as AdminUserRow;
  });

export const unverifyUser = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input) => z.object({ userId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { hasAdminRole } = await import("./neon/features.server");
    if (!(await hasAdminRole(context.userId))) throw new Error("Admins only");
    const W = await import("./neon/writes.server");
    return (await W.setVerified(data.userId, false)) as unknown as AdminUserRow;
  });

/** Aggregate-only platform metrics, available to authenticated admins. */
export const getAdminOverview = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    const { hasAdminRole } = await import("./neon/features.server");
    if (!(await hasAdminRole(context.userId))) throw new Error("Admins only");
    const { one } = await import("./neon/core.server");
    return await one<{
      users: number; verified: number; posts: number; replies: number;
      scheduled: number; likes: number; follows: number; reposts: number;
      new_users_7d: number;
    }>(`select
      (select count(*)::int from public.profiles) as users,
      (select count(*)::int from public.profiles where is_verified) as verified,
      (select count(*)::int from public.posts where status='published' and parent_post_id is null) as posts,
      (select count(*)::int from public.posts where status='published' and parent_post_id is not null) as replies,
      (select count(*)::int from public.posts where status='scheduled') as scheduled,
      (select count(*)::int from public.likes) as likes,
      (select count(*)::int from public.follows) as follows,
      (select count(*)::int from public.reposts) as reposts,
      (select count(*)::int from public.profiles where created_at >= now()-interval '7 days') as new_users_7d`);
  });
