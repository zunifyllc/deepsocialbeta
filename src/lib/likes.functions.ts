import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAuth } from "@/lib/auth-middleware";

export const toggleLike = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input) => z.object({ postId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await (await import("./neon/safety.server")).consumeSocialQuota(context.userId,"like");
    const W = await import("./neon/writes.server");
    await W.ensureActor(context.userId);
    await (await import("./post-visibility.server")).assertPublishedPostVisible(data.postId,context.userId);
    const target = await W.postAuthor(data.postId);
    if (!target || target.status !== "published") throw new Error("Post not found");
    if (target.author_id !== context.userId) {
      const { assertNotBlocked } = await import("./privacy-helpers.server");
      await assertNotBlocked(context.userId, target.author_id);
    }
    return W.toggleLike(context.userId, data.postId);
  });

export const getLikeStatus = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .validator((input) => z.object({ postId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await (await import("./post-visibility.server")).assertPublishedPostVisible(data.postId,context.userId);
    const { isLiked } = await import("./neon/social.server");
    return { liked: await isLiked(context.userId, data.postId) };
  });
