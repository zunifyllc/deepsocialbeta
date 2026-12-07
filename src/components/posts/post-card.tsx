import {PostReactions} from "./post-reactions";
import {ResilientImage} from "@/components/ui/resilient-image";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { BarChart3, FolderPlus, MessageCircle, MoreHorizontal, Pencil, Pin, PinOff, Repeat2, Share, Trash2 } from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { useAuth } from "@/hooks/use-auth";
import type { Post } from "@/lib/posts.functions";
import { LikeButton } from "./like-button";
import { RepostButton } from "./repost-button";
import { RepostModal } from "./repost-modal";
import { BookmarkButton } from "./bookmark-button";
import { PostContent } from "./post-content";
import { MediaGrid } from "./media-grid";
import { PollCard } from "./poll-card";
import { SaveToCollectionDialog } from "./save-to-collection-dialog";
import { EditPostModal } from "./edit-post-modal";
import { ReportPostDialog } from "./report-post-dialog";
import { canEditPost } from "@/lib/post-edit-helpers";
import { PrivacyMenuItems, BlockConfirmDialog } from "@/components/profile/privacy-menu";
import { togglePinPost } from "@/lib/profiles.functions";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { SITE_URL } from "@/lib/site";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";


interface PostCardProps {
  post: Post;
  /** Renders the "Pinned" header above the post. */
  pinned?: boolean;
  onPinChange?: () => void;
  showReply?: boolean;
  onDelete?: (id: string) => void;
  onRepostChange?: () => void;
  onBookmarkChange?: () => void;
}

export function PostCard({
  post,
  showReply = true,
  pinned = false,
  onPinChange,
  onDelete,
  onRepostChange,
  onBookmarkChange,
}: PostCardProps) {
  const { user, profile, refreshProfile } = useAuth();
  const togglePin = useServerFn(togglePinPost);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [collectionOpen, setCollectionOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [blockOpen, setBlockOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const isOwner = user?.id === post.author?.id;
  const canEdit = isOwner && canEditPost(post.created_at);

  if (!post.author) return null;

  const poll = Array.isArray(post.poll) ? post.poll[0] : post.poll;

  const reposter = post.repost?.repostedBy;
  const isPinned = pinned || profile?.pinned_post_id === post.id;

  const handleShare = async () => {
    const url = `${SITE_URL}/post/${post.id}`;
    if (post.status === "scheduled") return;
    if (typeof navigator.share === "function") {
      try { await navigator.share({ title: "DeepSocial post", url }); return; }
      catch (err) { if ((err as Error).name === "AbortError") return; }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Post link copied");
    } catch { toast.error("Could not copy the link"); }
  };

  const handleTogglePin = async () => {
    try {
      const updated = await togglePin({ data: { postId: post.id } });
      await refreshProfile();
      toast.success(updated.pinned_post_id === post.id ? "Pinned to your profile" : "Unpinned from your profile");
      onPinChange?.();
    } catch {
      toast.error("Could not update pinned post");
    }
  };

  return (
    <article className="border-b border-border px-4 py-3 transition-colors hover:bg-muted/20">
      {pinned && (
        <div className="mb-1 flex items-center gap-2 pl-12 text-sm font-semibold text-muted-foreground">
          <Pin className="h-4 w-4" />
          <span>Pinned</span>
        </div>
      )}

      {reposter && (
        <div className="mb-1 flex items-center gap-2 pl-12 text-sm font-semibold text-muted-foreground">
          <Repeat2 className="h-4 w-4" />
          <Link to="/$username" params={{ username: reposter.username }} className="hover:underline">
            {user?.id === reposter.id ? "You" : reposter.display_name ?? reposter.username} reposted
          </Link>
        </div>
      )}

      {post.repost?.quote_content && (
        <p className="mb-2 whitespace-pre-wrap pl-12 text-[15px] leading-normal"><PostContent content={post.repost.quote_content} /></p>
      )}

      <div className="flex gap-3">
        <Link to="/$username" params={{ username: post.author.username }} className="flex-shrink-0">
          <div className="h-10 w-10 overflow-hidden rounded-full bg-muted">
            {post.author.avatar_url ? (
              <ResilientImage src={post.author.avatar_url} alt={post.author.display_name ?? post.author.username} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-sm font-bold text-muted-foreground">
                {(post.author.display_name ?? post.author.username).charAt(0).toUpperCase()}
              </div>
            )}
          </div>
        </Link>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1">
            <Link
              to="/$username"
              params={{ username: post.author.username }}
              className="truncate font-bold hover:underline"
            >
              {post.author.display_name ?? post.author.username}
            </Link>
            {post.author.is_verified && (
              <svg className="h-4 w-4 flex-shrink-0 text-primary" fill="currentColor" viewBox="0 0 24 24">
                <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
              </svg>
            )}
            <span className="truncate text-sm text-muted-foreground">@{post.author.username}</span>
            <span className="text-muted-foreground">·</span>
            <Link
              to="/post/$postId"
              params={{ postId: post.id }}
              className="text-sm text-muted-foreground hover:underline"
            >
              {formatDistanceToNow(new Date(post.created_at), { addSuffix: true })}
            </Link>
            {post.is_edited && (
              <span
                className="text-sm text-muted-foreground"
                title={post.edited_at ? `Edited ${format(new Date(post.edited_at), "PPpp")}` : "Edited"}
              >
                · Edited{post.edited_at ? ` ${format(new Date(post.edited_at), "MMM d")}` : ""}
              </span>
            )}

            {user && (
              <div className="ml-auto flex-shrink-0">
                <DropdownMenu>
                  <DropdownMenuTrigger
                    aria-label="Post options"
                    className="rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => setCollectionOpen(true)}>
                      <FolderPlus className="mr-2 h-4 w-4" /> Save to collection...
                    </DropdownMenuItem>
                    {isOwner && (
                      <DropdownMenuItem asChild>
                        <Link to="/analytics/post/$postId" params={{ postId: post.id }}>
                          <BarChart3 className="mr-2 h-4 w-4" /> View analytics
                        </Link>
                      </DropdownMenuItem>
                    )}
                    {canEdit && (
                      <DropdownMenuItem onClick={() => setEditOpen(true)}>
                        <Pencil className="mr-2 h-4 w-4" /> Edit post
                      </DropdownMenuItem>
                    )}
                    {isOwner && (
                    <DropdownMenuItem onClick={handleTogglePin}>
                      {isPinned ? (
                        <>
                          <PinOff className="mr-2 h-4 w-4" /> Unpin from profile
                        </>
                      ) : (
                        <>
                          <Pin className="mr-2 h-4 w-4" /> Pin to profile
                        </>
                      )}
                    </DropdownMenuItem>
                    )}
                    {isOwner && onDelete && (
                      <DropdownMenuItem onClick={() => onDelete(post.id)} className="text-destructive">
                        <Trash2 className="mr-2 h-4 w-4" /> Delete post
                      </DropdownMenuItem>
                    )}
                    {!isOwner && <DropdownMenuItem onClick={() => setReportOpen(true)}>Report post</DropdownMenuItem>}
                    {!isOwner && (
                      <PrivacyMenuItems
                        userId={post.author.id}
                        username={post.author.username}
                        onBlockRequest={() => setBlockOpen(true)}
                      />
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            )}
          </div>

          <p className="mt-1 block whitespace-pre-wrap text-[15px] leading-normal">
            <PostContent content={post.content} />
          </p>


          {post.media_urls && post.media_urls.length > 0 && <MediaGrid media={post.media_urls} videoUrls={post.video_urls} />}

          {poll && <PollCard pollId={poll.id} />}
          {post.status!=="scheduled"&&<PostReactions postId={post.id} counts={post.reactions??{}}/>}

          <div className="mt-3 flex max-w-md items-center justify-between text-muted-foreground">
            {showReply && (
              <Link
                to="/post/$postId"
                params={{ postId: post.id }}
                className="group flex items-center gap-2 transition-colors hover:text-primary"
              >
                <div className="rounded-full p-2 group-hover:bg-primary/10">
                  <MessageCircle className="h-4 w-4" />
                </div>
                <span className="text-sm">{formatCount(post.reply_count)}</span>
              </Link>
            )}

            <RepostButton
              postId={post.id}
              initialCount={post.repost_count}
              onQuote={() => setQuoteOpen(true)}
              {...(onRepostChange ? { onChange: onRepostChange } : {})}
            />

            <LikeButton postId={post.id} initialLikes={post.like_count} />

            <BookmarkButton postId={post.id} {...(onBookmarkChange ? { onChange: onBookmarkChange } : {})} />

            <button type="button" aria-label="Share post" onClick={() => void handleShare()} disabled={post.status === "scheduled"} className="group flex items-center gap-2 transition-colors hover:text-primary disabled:opacity-50">
              <div className="rounded-full p-2 group-hover:bg-primary/10">
                <Share className="h-4 w-4" />
              </div>
            </button>

            {isOwner && onDelete && (
              <button
                onClick={() => onDelete(post.id)}
                className="group flex items-center gap-2 transition-colors hover:text-destructive"
              >
                <div className="rounded-full p-2 group-hover:bg-destructive/10">
                  <Trash2 className="h-4 w-4" />
                </div>
              </button>
            )}
          </div>
        </div>
      </div>

      <SaveToCollectionDialog
        postId={post.id}
        open={collectionOpen}
        onOpenChange={setCollectionOpen}
        {...(onBookmarkChange ? { onSaved: onBookmarkChange } : {})}
      />

      {canEdit && <EditPostModal post={post} open={editOpen} onOpenChange={setEditOpen} />}

      {user && !isOwner && <ReportPostDialog postId={post.id} open={reportOpen} onOpenChange={setReportOpen} />}
      {!isOwner && (
        <BlockConfirmDialog
          userId={post.author.id}
          username={post.author.username}
          open={blockOpen}
          onOpenChange={setBlockOpen}
        />
      )}

      <RepostModal
        post={post}
        open={quoteOpen}
        onOpenChange={setQuoteOpen}
        {...(onRepostChange ? { onSuccess: onRepostChange } : {})}
      />
    </article>
  );
}


function formatCount(n: number) {
  if (n === 0) return "";
  if (n < 1000) return String(n);
  if (n < 1_000_000) return `${(n / 1000).toFixed(1)}K`;
  return `${(n / 1_000_000).toFixed(1)}M`;
}
