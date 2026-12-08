import {PinnedPlatformAccounts} from "@/components/layout/pinned-platform-accounts";
import { Fragment } from "react";
import { FeedAdsAfter } from "@/components/ads/feed-ads";
import { SITE_URL } from "@/lib/site";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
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
  hashtag: fallback(z.string(), "").default(""),
});


export const Route = createFileRoute("/explore")({
  staticData: { sitemap: true },
  validateSearch: zodValidator(searchSchema),
  loaderDeps: ({ search }) => ({ hashtag: search['hashtag'] }),
  head: () => ({
    links: [{ rel: "canonical", href: `${SITE_URL}/explore` }],
    meta: [
      { property: "og:url", content: `${SITE_URL}/explore` },
      { title: "Explore / DeepSocial" },
      { name: "description", content: "Discover public posts and trending hashtags on DeepSocial." },
      { property: "og:title", content: "Explore / DeepSocial" },
      { property: "og:description", content: "Discover public posts and trending hashtags on DeepSocial." },
    ],
  }),
  loader:async({context,deps})=>{const tag=deps.hashtag.trim().replace(/^#/,"").slice(0,60);const page=await getFeedPage({data:{mode:tag?"hashtag":"global",hashtag:/^[a-z0-9_]{2,50}$/i.test(tag)?tag:undefined}});context.queryClient.setQueryData(["explore",tag,page.scope],{pages:[page],pageParams:[null as FeedCursor|null]});},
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
  const tag = hashtag.trim().replace(/^#/, "").slice(0, 60);
  const feed=useFeedPages(["explore",tag],tag?{mode:"hashtag",hashtag:/^[a-z0-9_]{2,50}$/i.test(tag)?tag:undefined}:{mode:"global"});
  const posts=feed.items;
  const remove = useServerFn(deletePost);

  const handleDelete = async (id: string) => {
    await remove({ data: { id } });
    queryClient.invalidateQueries({ queryKey: ["explore"] });
  };

  return (
    <AppShell>
      <div className="sticky top-0 z-10 border-b border-border bg-background/80 px-4 py-3 backdrop-blur-md">
        <div className="mb-3 flex items-center justify-between gap-2"><h1 className="text-xl font-bold">{tag ? `Posts with #${tag}` : "Explore"}</h1><Link to="/search" search={{q:"",tab:"people",page:0}} className="flex shrink-0 items-center gap-1 rounded-full border border-border px-3 py-2 text-sm font-semibold hover:bg-accent"><Users className="h-4 w-4"/>Find people</Link></div>
        <SearchBox />
      </div>

      <PinnedPlatformAccounts />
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
