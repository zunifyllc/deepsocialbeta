import { SITE_URL } from "@/lib/site";
import { Fragment, useEffect } from "react";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { useAuth } from "@/hooks/use-auth";
import { recordPostImpression } from "@/lib/analytics.functions";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/app-shell";
import { PostCard } from "@/components/posts/post-card";
import { PostComposer } from "@/components/posts/post-composer";
import { FeedAdsAfter, InlineOnClickAAd } from "@/components/ads/feed-ads";
import { getPost, getReplies, deletePost } from "@/lib/posts.functions";
import { useServerFn } from "@tanstack/react-start";

function serializeJsonLd(data: Record<string, unknown>) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export const Route = createFileRoute("/post/$postId")({
  staticData: { sitemap: true },
  loader: async ({ params, context }) => {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(params.postId)) throw notFound();
    const post = await getPost({ data: { postId: params.postId } });
    if (!post) throw notFound();
    await context.queryClient.ensureQueryData(repliesQueryOptions(params.postId));
    return { post };
  },
  head: ({ loaderData, params }) => {
    const post = loaderData?.post;
    const url = `${SITE_URL}/post/${params.postId}`;
    const authorName =
      post?.author?.display_name?.trim() ||
      (post?.author?.username ? `@${post.author.username}` : "DeepSocial");
    const cleanText = (post?.content ?? "").replace(/\s+/g, " ").trim();
    const titleSnippet =
      cleanText.length > 60 ? `${cleanText.slice(0, 57)}…` : cleanText;
    const description =
      cleanText.length > 155
        ? `${cleanText.slice(0, 152)}…`
        : cleanText || `View post by ${authorName} on DeepSocial.`;
    const title = post
      ? titleSnippet
        ? `${authorName} on DeepSocial: "${titleSnippet}"`
        : `${authorName} on DeepSocial`
      : "Post / DeepSocial";
    const image =
      post?.media_urls?.[0] ||
      post?.author?.avatar_url ||
      `${SITE_URL}/icons/apple-touch-icon.png`;

    const scripts = post
      ? [
          {
            type: "application/ld+json",
            children: serializeJsonLd({
              "@context": "https://schema.org",
              "@type": "SocialMediaPosting",
              "@id": url,
              url,
              headline: titleSnippet || `${authorName} on DeepSocial`,
              ...(cleanText ? { articleBody: cleanText } : {}),
              datePublished: post.created_at,
              dateModified: post.updated_at || post.created_at,
              ...(post.media_urls?.length ? { image: post.media_urls } : {}),
              ...(post.author
                ? {
                    author: {
                      "@type": "Person",
                      name: post.author.display_name || post.author.username,
                      alternateName: `@${post.author.username}`,
                      url: `${SITE_URL}/${post.author.username}`,
                      ...(post.author.avatar_url
                        ? { image: post.author.avatar_url }
                        : {}),
                    },
                  }
                : {}),
              interactionStatistic: [
                {
                  "@type": "InteractionCounter",
                  interactionType: "https://schema.org/LikeAction",
                  userInteractionCount: post.like_count ?? 0,
                },
                {
                  "@type": "InteractionCounter",
                  interactionType: "https://schema.org/CommentAction",
                  userInteractionCount: post.reply_count ?? 0,
                },
                {
                  "@type": "InteractionCounter",
                  interactionType: "https://schema.org/ShareAction",
                  userInteractionCount: post.repost_count ?? 0,
                },
              ],
              publisher: {
                "@type": "Organization",
                name: "DeepSocial",
                url: SITE_URL,
              },
            }),
          },
        ]
      : [];

    return {
      links: [{ rel: "canonical", href: url }],
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:type", content: "article" },
        { property: "og:url", content: url },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:image", content: image },
        {
          name: "twitter:card",
          content: post?.media_urls?.[0] ? "summary_large_image" : "summary",
        },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        { name: "twitter:image", content: image },
      ],
      scripts,
    };
  },
  component: PostDetailPage,
});

const repliesQueryOptions = (postId: string) => ({
  queryKey: ["replies", postId],
  queryFn: () => getReplies({ data: { postId } }),
});

function PostDetailPage() {
  const { post } = Route.useLoaderData();
  const queryClient = useQueryClient();
  const { data: replies } = useSuspenseQuery(repliesQueryOptions(post.id));
  const remove = useServerFn(deletePost);
  const { user } = useAuth();
  const recordImpression = useServerFn(recordPostImpression);

  useEffect(() => {
    if (!user || user.id === post.author?.id) return;
    recordImpression({ data: { postId: post.id } }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, post.id]);

  const handleDelete = async (id: string) => {
    await remove({ data: { id } });
    queryClient.invalidateQueries({ queryKey: ["replies", post.id] });
  };

  return (
    <AppShell>
      <div className="sticky top-0 z-10 flex items-center gap-4 border-b border-border bg-background/80 px-4 py-2 backdrop-blur-md">
        <Link to={user ? "/home" : "/explore"} className="rounded-full p-2 transition-colors hover:bg-accent">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="text-xl font-bold">Post</h1>
      </div>

      <PostCard post={post} showReply={false} onDelete={handleDelete} />

      <InlineOnClickAAd testId="post-detail-onclicka-ad" />

      <div className="border-b border-border">
        <PostComposer
          parentPostId={post.id}
          placeholder="Post your reply"
          buttonText="Reply"
          onSuccess={() => queryClient.invalidateQueries({ queryKey: ["replies", post.id] })}
        />
      </div>

      <div>
        {replies?.map((reply, index) => (
          <Fragment key={reply.id}>
            <PostCard post={reply} onDelete={handleDelete} />
            <FeedAdsAfter position={index + 1} />
          </Fragment>
        ))}
        {replies?.length === 0 && (
          <div className="p-8 text-center text-muted-foreground">
            <p className="text-xl font-bold">No replies yet</p>
            <p className="mt-2">Be the first to reply.</p>
          </div>
        )}
      </div>
    </AppShell>
  );
}
