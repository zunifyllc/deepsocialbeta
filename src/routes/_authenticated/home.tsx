import {PinnedPlatformAccounts} from "@/components/layout/pinned-platform-accounts";
import {useFeedPages} from "@/hooks/use-feed-pages";
import {FeedMore} from "@/components/posts/feed-more";
import { Fragment } from "react";
import { FeedAdsAfter } from "@/components/ads/feed-ads";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AppShell } from "@/components/layout/app-shell";
import { PostComposer } from "@/components/posts/post-composer";
import { PostCard } from "@/components/posts/post-card";
import { deletePost } from "@/lib/posts.functions";
import { useServerFn } from "@tanstack/react-start";

type FeedTab = "for-you" | "following";

export const Route = createFileRoute("/_authenticated/home")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Home / DeepSocial" },
      { name: "description", content: "Your personalized timeline on DeepSocial." },
    ],
  }),
  component: HomePage,
});


function HomePage() {
  const [activeTab, setActiveTab] = useState<FeedTab>("for-you");
  const queryClient = useQueryClient();
  const feed=useFeedPages(["feed",activeTab],{mode:activeTab});
  const posts=feed.items;
  const remove = useServerFn(deletePost);

  const handleDelete = async (id: string) => {
    await remove({ data: { id } });
    queryClient.invalidateQueries({ queryKey: ["feed"] });
  };

  return (
    <AppShell>
      <div className="sticky top-0 z-10 border-b border-border bg-background/80 backdrop-blur-md">
        <h1 className="px-4 py-3 text-xl font-bold">Home</h1>
        <div className="flex">
          {(["for-you", "following"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`relative flex-1 py-4 text-sm font-medium capitalize transition-colors hover:bg-accent/50 ${
                activeTab === tab ? "font-bold text-foreground" : "text-muted-foreground"
              }`}
            >
              {tab.replace("-", " ")}
              {activeTab === tab && <div className="absolute bottom-0 left-1/2 h-1 w-16 -translate-x-1/2 rounded-full bg-primary" />}
            </button>
          ))}
        </div>
      </div>

      <PinnedPlatformAccounts />
      <div id="compose" className="scroll-mt-20">
        <PostComposer onSuccess={() => queryClient.invalidateQueries({ queryKey: ["feed"] })} />
      </div>

      <div>
        {posts?.filter(post => !!post.author).map((post, index) => (
          <Fragment key={post.feedKey ?? post.id}>
          <PostCard
            post={post}
            onDelete={handleDelete}
            onRepostChange={() => queryClient.invalidateQueries({ queryKey: ["feed"] })}
          />
          <FeedAdsAfter position={index + 1} />
          </Fragment>
        ))}
        {feed.isPending&&<p className="p-8 text-center text-muted-foreground">Loading posts…</p>}
        {feed.isError&&!feed.isFetchNextPageError&&<p role="alert" className="p-4 text-center">Could not load posts. <button className="underline" onClick={()=>void feed.refetch()}>Retry</button></p>}
        <FeedMore {...feed}/>
        {!feed.isPending&&!feed.isError&&posts.length === 0 && (
          <div className="p-8 text-center text-muted-foreground">
            <p className="text-xl font-bold">Welcome to your timeline</p>
            <p className="mt-2">{activeTab === "following" ? "Follow people to see their posts here." : "No public posts yet. Be the first to post!"}</p>
          </div>
        )}
      </div>
    </AppShell>
  );
}
