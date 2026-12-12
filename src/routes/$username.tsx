import { SITE_URL } from "@/lib/site";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { Fragment, useEffect, useState } from "react";
import { useSuspenseQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { AppShell } from "@/components/layout/app-shell";
import { ProfileHeader } from "@/components/profile/profile-header";
import { PostCard } from "@/components/posts/post-card";
import { FeedAdsAfter, InlineOnClickAAd } from "@/components/ads/feed-ads";
import { getProfileByUsername, getPinnedPost } from "@/lib/profiles.functions";
import { getUserLikedPosts, deletePost } from "@/lib/posts.functions";
import { getFollowCounts } from "@/lib/follows.functions";
import { getFeedPage, type FeedCursor } from "@/lib/feed-page.functions";
import {useFeedPages} from "@/hooks/use-feed-pages";
import {FeedMore} from "@/components/posts/feed-more";
import type { ProfileTab } from "@/components/profile/profile-header";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import { recordProfileVisit } from "@/lib/analytics.functions";
import { useRelationshipState } from "@/components/profile/privacy-menu";

const QA_TEST_USERNAME_RE = /^qa[a-f0-9]{10,}$/i;

function normalizeWebsiteUrl(raw: string | null | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function serializeJsonLd(data: Record<string, unknown>) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export const Route = createFileRoute("/$username")({
  staticData: { sitemap: true },
  loader: async ({ params, context }) => {
    const profile = await getProfileByUsername({ data: { username: params.username } });
    if (!profile) throw notFound();
    const [counts, initialPostsPage] = await Promise.all([
      context.queryClient.ensureQueryData(followCountsQueryOptions(profile.id)),
      getFeedPage({ data: { mode: "profile", userId: profile.id } }),
    ]);
    context.queryClient.setQueryData(
      ["user-posts", profile.id, "profile", initialPostsPage.scope],
      {
        pages: [initialPostsPage],
        pageParams: [null as FeedCursor | null],
      },
    );
    return { profile, counts };
  },
  head: ({ loaderData, params }) => {
    const profile = loaderData?.profile;
    const counts = loaderData?.counts;
    const username = profile?.username ?? params.username;
    const isQaTestAccount = QA_TEST_USERNAME_RE.test(username);
    const safeWebsiteUrl = normalizeWebsiteUrl(profile?.website);
    const url = `${SITE_URL}/${username}`;
    const displayName = profile?.display_name?.trim() || `@${username}`;
    const title = profile
      ? `${displayName} (@${username}) / DeepSocial`
      : `@${params.username} / DeepSocial`;
    const cleanBio = (profile?.bio ?? "").replace(/\s+/g, " ").trim();
    const description = cleanBio
      ? cleanBio.length > 155
        ? `${cleanBio.slice(0, 152)}…`
        : cleanBio
      : `View ${displayName} (@${username}) on DeepSocial.`;
    const image =
      profile?.avatar_url ||
      profile?.banner_url ||
      `${SITE_URL}/icons/apple-touch-icon.png`;

    const scripts = profile && !isQaTestAccount
      ? [
          {
            type: "application/ld+json",
            children: serializeJsonLd({
              "@context": "https://schema.org",
              "@type": "ProfilePage",
              "@id": url,
              url,
              name: title,
              dateCreated: profile.created_at,
              dateModified: profile.updated_at || profile.created_at,
              mainEntity: {
                "@type": "Person",
                name: profile.display_name || profile.username,
                alternateName: `@${profile.username}`,
                identifier: profile.id,
                ...(cleanBio ? { description: cleanBio } : {}),
                url,
                ...(profile.avatar_url ? { image: profile.avatar_url } : {}),
                ...(safeWebsiteUrl ? { sameAs: [safeWebsiteUrl] } : {}),
                interactionStatistic: [
                  {
                    "@type": "InteractionCounter",
                    interactionType: "https://schema.org/FollowAction",
                    userInteractionCount: counts?.followers ?? 0,
                  },
                ],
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
        ...(isQaTestAccount ? [{ name: "robots", content: "noindex, nofollow" }] : []),
        { property: "og:type", content: "profile" },
        { property: "og:url", content: url },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:image", content: image },
        { property: "profile:username", content: username },
        {
          name: "twitter:card",
          content: profile?.banner_url ? "summary_large_image" : "summary",
        },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        { name: "twitter:image", content: image },
      ],
      scripts,
    };
  },
  component: ProfilePage,
});

const pinnedPostQueryOptions = (userId: string) => ({
  queryKey: ["pinned-post", userId],
  queryFn: () => getPinnedPost({ data: { userId } }),
});

const likedPostsQueryOptions = (userId: string, enabled: boolean) => ({
  queryKey: ["user-likes", userId],
  queryFn: () => getUserLikedPosts({ data: { userId } }),
  enabled,
});

const followCountsQueryOptions = (userId: string) => ({
  queryKey: ["follow-counts", userId],
  queryFn: () => getFollowCounts({ data: { userId } }),
});

function ProfilePage() {
  const { profile } = Route.useLoaderData();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<ProfileTab>("posts");
  const queryClient = useQueryClient();
  const mode=activeTab==="posts"||activeTab==="likes"?"profile":activeTab;
  const feed=useFeedPages(["user-posts",profile.id,mode],{mode,userId:profile.id},activeTab!=="likes");
  const { data: counts } = useSuspenseQuery(followCountsQueryOptions(profile.id));
  const { data: pinnedPost } = useQuery(pinnedPostQueryOptions(profile.id));
  const isOwnProfile = user?.id === profile.id;
  const { data: likedPosts } = useQuery(likedPostsQueryOptions(profile.id, activeTab === "likes" && isOwnProfile));
  const remove = useServerFn(deletePost);
  const recordVisit = useServerFn(recordProfileVisit);

  const { data: privacyState } = useRelationshipState(profile.id);
  const blockState: "by-me" | "by-them" | null =
    profile.blockState ??
    (privacyState?.isBlocked ? "by-me" : privacyState?.blockedByThem ? "by-them" : null);

  useEffect(() => {
    if (!user || isOwnProfile || blockState) return;
    recordVisit({ data: { profileId: profile.id } }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, profile.id, isOwnProfile]);

  const handleDelete = async (id: string) => {
    await remove({ data: { id } });
    queryClient.invalidateQueries({ queryKey: ["user-posts", profile.id] });
    queryClient.invalidateQueries({ queryKey: ["user-reposts", profile.id] });
    queryClient.invalidateQueries({ queryKey: ["pinned-post", profile.id] });
  };

  const invalidatePinned = () => {
    queryClient.invalidateQueries({ queryKey: ["pinned-post", profile.id] });
  };

  const invalidateFeeds = () => {
    queryClient.invalidateQueries({ queryKey: ["user-posts", profile.id] });
    queryClient.invalidateQueries({ queryKey: ["user-reposts", profile.id] });
  };

  const filteredPosts=activeTab==="likes"?likedPosts??[]:feed.items.filter(p=>!(activeTab==="posts"&&p.id===pinnedPost?.id));

  return (
    <AppShell>
      <ProfileHeader
        profile={profile}
        followingCount={counts?.following ?? 0}
        followersCount={counts?.followers ?? 0}
        activeTab={activeTab}
        onTabChange={setActiveTab}
      />

      {blockState ? (
        <div className="p-8 text-center text-muted-foreground">
          <p className="text-xl font-bold">
            {blockState === "by-me"
              ? "You have blocked this account"
              : "You are blocked from viewing this profile"}
          </p>
          <p className="mt-2">
            {blockState === "by-me"
              ? `Unblock @${profile.username} to see their profile and posts again.`
              : `@${profile.username} has blocked you, so their posts and profile are hidden.`}
          </p>
        </div>
      ) : (
      <div>
        {activeTab === "posts" && pinnedPost && (
          <PostCard
            key={`pinned-${pinnedPost.id}`}
            post={pinnedPost}
            pinned
            onPinChange={invalidatePinned}
            onDelete={handleDelete}
            onRepostChange={invalidateFeeds}
          />
        )}
        {activeTab === "likes" && !isOwnProfile ? (
          <div className="p-8 text-center text-muted-foreground">
            <p className="text-xl font-bold">Likes are private</p>
            <p className="mt-2">Only {profile.username} can see the posts they liked.</p>
          </div>
        ) : (
          <>
            {filteredPosts?.map((post, index) => (
              <Fragment key={post.feedKey ?? post.id}>
                <PostCard
                  post={post}
                  onDelete={handleDelete}
                  onPinChange={invalidatePinned}
                  onRepostChange={invalidateFeeds}
                />
                <FeedAdsAfter position={index + 1} />
              </Fragment>
            ))}
            {filteredPosts && filteredPosts.length > 0 && filteredPosts.length < 5 && (
              <InlineOnClickAAd slotIndex={1} testId="profile-inline-onclicka-ad" />
            )}
          </>
        )}
        {activeTab!=="likes"&&feed.isPending&&<p className="p-8 text-center text-muted-foreground">Loading posts…</p>}
        {activeTab!=="likes"&&feed.isError&&!feed.isFetchNextPageError&&<p role="alert" className="p-4 text-center">Could not load posts. <button className="underline" onClick={()=>void feed.refetch()}>Retry</button></p>}
        {activeTab!=="likes"&&<FeedMore {...feed}/>}
        {(!feed.isPending||activeTab==="likes")&&!feed.isError&&!(activeTab==="posts"&&pinnedPost)&&filteredPosts?.length === 0 && (activeTab !== "likes" || isOwnProfile) && (
          <div className="p-8 text-center text-muted-foreground">
            <p className="text-xl font-bold">No posts yet</p>
            <p className="mt-2">
              {activeTab === "reposts"
                ? `When @${profile.username} reposts, they'll show up here.`
                : `When @${profile.username} posts, they'll show up here.`}
            </p>
          </div>
        )}
      </div>
      )}
    </AppShell>
  );
}
