import { useFeedPages } from "@/hooks/use-feed-pages";
import { FeedMore } from "@/components/posts/feed-more";
import { Fragment, useEffect, useMemo, useState } from "react";
import { FeedAdsAfter } from "@/components/ads/feed-ads";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AppShell } from "@/components/layout/app-shell";
import { PostComposer } from "@/components/posts/post-composer";
import { PostCard } from "@/components/posts/post-card";
import { deletePost } from "@/lib/posts.functions";
import { getTrendingHashtags } from "@/lib/trending.functions";
import { useServerFn } from "@tanstack/react-start";
import { SlidersHorizontal } from "lucide-react";

type FeedTab = "for-you" | "following";
const DEFAULT_TOPICS = ["AI", "Tech", "Startups", "Cricket", "Design", "News", "Crypto"];
const TOPICS_KEY = "deepsocial:feed-topics";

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
  const [selectedTopics, setSelectedTopics] = useState<string[]>([]);
  const queryClient = useQueryClient();

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(TOPICS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setSelectedTopics(parsed.filter((t): t is string => typeof t === "string" && /^[a-z0-9_]{2,50}$/i.test(t)).slice(0, 10));
      }
    } catch {}
  }, []);

  const { data: trending } = useQuery({
    queryKey: ["trending-hashtags", "home-pills"],
    queryFn: () => getTrendingHashtags({ data: { limit: 6 } }),
    staleTime: 5 * 60 * 1000,
  });

  const topicChoices = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const tag of [...(trending?.map((t) => t.hashtag) ?? []), ...DEFAULT_TOPICS]) {
      const k = tag.toLowerCase();
      if (!seen.has(k)) { seen.add(k); list.push(tag); }
    }
    return list.slice(0, 10);
  }, [trending]);

  const toggleTopic = (topic: string) => {
    setSelectedTopics((prev) => {
      const exists = prev.some((t) => t.toLowerCase() === topic.toLowerCase());
      const next = exists ? prev.filter((t) => t.toLowerCase() !== topic.toLowerCase()) : [...prev, topic].slice(0, 10);
      try { window.localStorage.setItem(TOPICS_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const clearTopics = () => {
    setSelectedTopics([]);
    try { window.localStorage.removeItem(TOPICS_KEY); } catch {}
  };

  const activeTopics = activeTab === "for-you" && selectedTopics.length > 0 ? selectedTopics : undefined;
  const feed = useFeedPages(["feed", activeTab, ...(activeTopics ?? [])], { mode: activeTab, topics: activeTopics });
  const posts = feed.items;
  const remove = useServerFn(deletePost);

  const handleDelete = async (id: string) => {
    await remove({ data: { id } });
    queryClient.invalidateQueries({ queryKey: ["feed"] });
  };

  return (
    <AppShell>
      <div className="sticky top-0 z-10 border-b border-border bg-background/95 backdrop-blur-md">
        <h1 className="sr-only">Home</h1>
        <div className="flex">
          {(["for-you", "following"] as const).map((tab) => (
            <button key={tab} onClick={() => setActiveTab(tab)} className={`relative flex-1 py-4 text-[15px] font-medium capitalize transition-colors hover:bg-accent/50 ${activeTab === tab ? "font-bold text-foreground" : "text-muted-foreground"}`}>
              {tab === "for-you" ? "For you" : "Following"}
              {activeTab === tab && <div className="absolute bottom-0 left-1/2 h-1 w-14 -translate-x-1/2 rounded-full bg-primary" />}
            </button>
          ))}
        </div>
        {activeTab === "for-you" && (
          <div className="flex items-center gap-1.5 overflow-x-auto border-t border-border/60 px-3 py-2" aria-label="Tune your For you algorithm">
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <button type="button" onClick={clearTopics} className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${selectedTopics.length === 0 ? "bg-primary text-primary-foreground" : "border border-border text-muted-foreground hover:bg-accent"}`}>All</button>
            {topicChoices.map((topic) => {
              const isActive = selectedTopics.some((t) => t.toLowerCase() === topic.toLowerCase());
              return (
                <button key={topic} type="button" onClick={() => toggleTopic(topic)} className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${isActive ? "bg-primary text-primary-foreground" : "border border-border text-muted-foreground hover:bg-accent"}`}>
                  #{topic}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div id="compose" className="scroll-mt-20">
        <PostComposer onSuccess={() => queryClient.invalidateQueries({ queryKey: ["feed"] })} />
      </div>

      <div>
        {posts?.filter((post) => !!post.author).map((post, index) => (
          <Fragment key={post.feedKey ?? post.id}>
            <PostCard post={post} onDelete={handleDelete} onRepostChange={() => queryClient.invalidateQueries({ queryKey: ["feed"] })} />
            <FeedAdsAfter position={index + 1} />
          </Fragment>
        ))}
        {feed.isPending && <p className="p-8 text-center text-muted-foreground">Loading posts…</p>}
        {feed.isError && !feed.isFetchNextPageError && <p role="alert" className="p-4 text-center">Could not load posts. <button className="underline" onClick={() => void feed.refetch()}>Retry</button></p>}
        <FeedMore {...feed} />
        {!feed.isPending && !feed.isError && posts.length === 0 && (
          <div className="p-8 text-center text-muted-foreground">
            <p className="text-xl font-bold">Welcome to your timeline</p>
            <p className="mt-2">{activeTab === "following" ? "Follow people to see their posts here." : "No public posts yet. Be the first to post!"}</p>
          </div>
        )}
      </div>
    </AppShell>
  );
}
