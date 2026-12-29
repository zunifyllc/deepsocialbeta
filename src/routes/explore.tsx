import { Fragment } from "react";
import { FeedAdsAfter } from "@/components/ads/feed-ads";
import { SITE_URL } from "@/lib/site";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { zodValidator } from "@tanstack/zod-adapter";
import { z } from "zod";
import { AppShell } from "@/components/layout/app-shell";
import { SearchBox } from "@/components/search/search-box";
import { Users } from "lucide-react";
import { PostCard } from "@/components/posts/post-card";
import { deletePost } from "@/lib/posts.functions";
import {getFeedPage,type FeedCursor} from "@/lib/feed-page.functions";
import {useFeedPages} from "@/hooks/use-feed-pages";
import {FeedMore} from "@/components/posts/feed-more";
import { useServerFn } from "@tanstack/react-start";

const searchSchema = z.object({
  hashtag: z.string().optional().catch(undefined),
});

function normalizeHashtag(raw: string): string {
  const cleaned = raw.trim().replace(/^#/, "").slice(0, 60);
  return /^[a-z0-9_]{2,50}$/i.test(cleaned) ? cleaned : "";
}

export const Route = createFileRoute("/explore")({
  staticData: { sitemap: true },
  validateSearch: zodValidator(searchSchema),
  loaderDeps: ({ search }) => ({ hashtag: search.hashtag ?? "" }),
  loader: async ({ context, deps }) => {
    const validTag = normalizeHashtag(deps.hashtag);
    try {
      const page = await getFeedPage({
        data: validTag ? { mode: "hashtag", hashtag: validTag } : { mode: "global" },
      });
      context.queryClient.setQueryData(["explore", validTag, page.scope], {
        pages: [page],
        pageParams: [null as FeedCursor | null],
      });
    } catch (err) {
      console.error("explore loader failed (graceful fallback):", err);
    }
    return { tag: validTag };
  },
  head: ({ loaderData }) => {
    const tag = loaderData?.tag ?? "";
    const url = tag
      ? `${SITE_URL}/explore?hashtag=${encodeURIComponent(tag)}`
      : `${SITE_URL}/explore`;
    const title = tag
      ? `#${tag} — Trending Posts & Hashtag Feed | DeepSocial`
      : "Explore DeepSocial (2026) — Public Posts, Creators & Trending Hashtags";
    const description = tag
      ? `Explore public posts, photos, videos, and community conversations tagged #${tag} on DeepSocial.`
      : "Discover public posts, trending hashtags, creators, and real-time community discussions on DeepSocial by Zunify LLC.";
    const keywords = tag
      ? `#${tag}, ${tag} posts, deepsocial #${tag}, trending hashtags 2026, social media community, deepsocial`
      : "deepsocial, explore social feed 2026, microblogging community platform, trending hashtags, creator social network, share posts photos videos, zunify llc";
    const jsonLd = JSON.stringify([
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        "@id": url,
        url,
        name: title,
        description,
        isPartOf: { "@id": `${SITE_URL}/#website` },
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "DeepSocial", item: `${SITE_URL}/explore` },
          ...(tag ? [{ "@type": "ListItem", position: 2, name: `#${tag}`, item: url }] : []),
        ],
      },
    ]).replace(/</g, "\\u003c");

    return {
      links: [{ rel: "canonical", href: url }],
      meta: [
        { title },
        { name: "description", content: description },
        { name: "keywords", content: keywords },
        { name: "robots", content: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" },
        { property: "og:type", content: "website" },
        { property: "og:url", content: url },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
      ],
      scripts: [{ type: "application/ld+json", children: jsonLd }],
    };
  },
  component: ExplorePage,
  errorComponent: ({ error }) => (
    <div role="alert" className="p-8 text-center text-muted-foreground">
      {(error as Error).message}
    </div>
  ),
  notFoundComponent: () => <div className="p-8 text-center text-muted-foreground">Nothing here.</div>,
});

function ExplorePage() {
  const queryClient = useQueryClient();
  const { hashtag } = Route.useSearch();
  const tag = normalizeHashtag(hashtag ?? "");
  const feed = useFeedPages(
    ["explore", tag],
    tag ? { mode: "hashtag", hashtag: tag } : { mode: "global" },
  );
  const posts = feed.items;
  const remove = useServerFn(deletePost);

  const handleDelete = async (id: string) => {
    await remove({ data: { id } });
    queryClient.invalidateQueries({ queryKey: ["explore"] });
  };

  return (
    <AppShell>
      <div className="sticky top-0 z-10 border-b border-border bg-background/80 px-4 py-3 backdrop-blur-md">
        <div className="mb-3 flex items-center justify-between gap-2"><h1 className="text-xl font-bold">{tag ? `Posts with #${tag}` : "Explore"}</h1><Link to="/search" search={{ tab: "people" }} className="flex shrink-0 items-center gap-1 rounded-full border border-border px-3 py-2 text-sm font-semibold hover:bg-accent"><Users className="h-4 w-4"/>Find people</Link></div>
        <SearchBox />
      </div>

      <div>
        {posts?.filter(post => !!post.author).map((post, index) => (
          <Fragment key={post.feedKey ?? post.id}>
          <PostCard post={post} onDelete={handleDelete} />
          <FeedAdsAfter position={index + 1} />
          </Fragment>
        ))}
        {feed.isPending&&<p className="p-8 text-center text-muted-foreground">Loading posts…</p>}
        {feed.isError&&!feed.isFetchNextPageError&&<p role="alert" className="p-4 text-center">Could not load posts. <button className="underline" onClick={()=>void feed.refetch()}>Retry</button></p>}
        <FeedMore {...feed}/>
        {!feed.isPending&&!feed.isError&&posts.length === 0 && (
          <div className="p-8 text-center text-muted-foreground">
            <p>{tag ? `No posts with #${tag} yet.` : "No posts yet."}</p>
          </div>
        )}
      </div>
    </AppShell>
  );
}
