// Neon-backed post reads. Shapes match the Supabase/PostgREST payloads the UI
// already consumes (see `Post` in src/lib/posts.functions.ts).
import { q, one, type Row } from "./core.server";
const currentViewer=async()=> (await import("../privacy-helpers.server")).getViewerId();

export const POST_COLUMNS = `
  p.id,
  p.content,
  p.parent_post_id,
  coalesce(p.media_urls, '{}'::text[]) as media_urls,
  array(select m.public_url from public.media_assets m where m.public_url=any(p.media_urls) and m.media_kind='video' and m.owner_id=p.author_id) as video_urls,
  p.like_count,
  p.reply_count,
  p.repost_count,
  p.created_at,
  p.updated_at,
  p.edited_at,
  p.is_edited,
  p.status,
  p.scheduled_at,
  case when a.id is null then null else jsonb_build_object('id',a.id,'username',a.username,'display_name',a.display_name,'avatar_url',a.avatar_url,'is_verified',a.is_verified) end as author,
  (select jsonb_build_object('id', pl.id) from polls pl where pl.post_id = p.id limit 1) as poll
`;

export const FROM_POSTS = `from posts p left join profiles a on a.id = p.author_id`;

/** `author_id <> all(hidden)` guard that is a no-op for an empty list. */
const NOT_HIDDEN = `(coalesce(cardinality($1::uuid[]), 0) = 0 or p.author_id <> all($1::uuid[]))`;

export interface FeedOptions {
  limit: number;
  cursor?: string | undefined;
  hidden: string[];
  followingUserId?: string | undefined;
}

export async function listFeedPosts(opts: FeedOptions): Promise<Row[]> {
  return q(
    `select ${POST_COLUMNS} ${FROM_POSTS}
     where p.status = 'published' and p.parent_post_id is null and ${NOT_HIDDEN}
       and ($2::timestamptz is null or p.created_at < $2::timestamptz)
       and public.can_view_published_post(p.id,$5::uuid)
       and ($4::uuid is null or p.author_id = $4::uuid or exists (
         select 1 from follows f where f.follower_id = $4::uuid and f.following_id = p.author_id
       ))
     order by p.created_at desc limit $3`,
    [opts.hidden, opts.cursor ?? null, opts.limit, opts.followingUserId ?? null,await currentViewer()],
  );
}

export async function listUserPosts(userId: string, opts: FeedOptions): Promise<Row[]> {
  return q(
    `select ${POST_COLUMNS} ${FROM_POSTS}
     where p.author_id = $4::uuid and p.status = 'published' and p.parent_post_id is null and ${NOT_HIDDEN}
       and public.can_view_published_post(p.id,$5::uuid)
       and ($2::timestamptz is null or p.created_at < $2::timestamptz)
     order by p.created_at desc limit $3`,
    [opts.hidden, opts.cursor ?? null, opts.limit, userId,await currentViewer()],
  );
}

export async function getPostById(postId: string): Promise<Row | null> {
  // Internal owner-only mutation flows (scheduled-post creation/edit) need to
  // read drafts. Never expose this reader in a public server function.
  return one(`select ${POST_COLUMNS} ${FROM_POSTS} where p.id = $1::uuid`, [postId]);
}

/** Public post URL: scheduled posts must not be accessible by guessing UUIDs. */
export async function getPublishedPostById(postId: string): Promise<Row | null> {
  return one(
    `select ${POST_COLUMNS} ${FROM_POSTS} where p.id = $1::uuid and p.status = 'published' and public.can_view_published_post(p.id,$2::uuid)`,
    [postId,await currentViewer()],
  );
}

export async function listReplies(postId: string, hidden: string[]): Promise<Row[]> {
  return q(
    `select ${POST_COLUMNS} ${FROM_POSTS}
     where p.parent_post_id = $2::uuid and p.status = 'published' and ${NOT_HIDDEN}
       and public.can_view_published_post(p.id,$3::uuid)
     order by p.created_at asc`,
    [hidden, postId,await currentViewer()],
  );
}

export async function listScheduledPosts(userId: string): Promise<Row[]> {
  return q(
    `select ${POST_COLUMNS} ${FROM_POSTS}
     where p.author_id = $1::uuid and p.status = 'scheduled'
     order by p.scheduled_at asc nulls last`,
    [userId],
  );
}

export async function listLikedPosts(userId: string, limit = 50): Promise<Row[]> {
  return q(
    `select ${POST_COLUMNS} ${FROM_POSTS}
     join likes l on l.post_id = p.id
     where l.user_id = $1::uuid and p.status = 'published' and public.can_view_published_post(p.id,$1::uuid)
     order by l.created_at desc limit $2`,
    [userId, limit],
  );
}

export async function getPinnedPost(userId: string): Promise<Row | null> {
  return one(
    `select ${POST_COLUMNS} ${FROM_POSTS}
     where p.id = (select pinned_post_id from profiles where id = $1::uuid)
       and p.status = 'published' and public.can_view_published_post(p.id,$2::uuid)`,
    [userId,await currentViewer()],
  );
}

export interface RepostFeedOptions extends FeedOptions {
  userId?: string | undefined;
  postId?: string | undefined;
}

/** Reposts shaped as feed items: the original post plus `repost` metadata. */
export async function listRepostFeedItems(opts: RepostFeedOptions): Promise<Row[]> {
  const rows = await q<Row>(
    `select r.id as repost_id, r.created_at as reposted_at, r.quote_content,
            jsonb_build_object('id',u.id,'username',u.username,'display_name',u.display_name,'avatar_url',u.avatar_url,'is_verified',u.is_verified) as reposted_by, ${POST_COLUMNS}
     from reposts r
     join posts p on p.id = r.post_id
     join profiles u on u.id = r.user_id
     left join profiles a on a.id = p.author_id
     where ${NOT_HIDDEN}
       and (coalesce(cardinality($1::uuid[]), 0) = 0 or r.user_id <> all($1::uuid[]))
       and ($2::timestamptz is null or r.created_at < $2::timestamptz)
       and ($4::uuid is null or r.user_id = $4::uuid)
       and ($5::uuid is null or r.post_id = $5::uuid)
       and p.status = 'published'
       and public.can_view_published_post(p.id,$7::uuid) and public.can_view_author_content(r.user_id,$7::uuid)
       and ($6::uuid is null or r.user_id = $6::uuid or exists (
         select 1 from follows f where f.follower_id = $6::uuid and f.following_id = r.user_id
       ))
     order by r.created_at desc limit $3`,
    [opts.hidden, opts.cursor ?? null, opts.limit, opts.userId ?? null, opts.postId ?? null, opts.followingUserId ?? null,await currentViewer()],
  );

  return rows.map((row) => {
    const { repost_id, reposted_at, quote_content, reposted_by, ...post } = row;
    return {
      ...post,
      feedKey: `repost-${String(repost_id)}`,
      repost: {
        id: repost_id,
        reposted_at,
        quote_content: quote_content ?? null,
        repostedBy: reposted_by,
      },
    } as Row;
  });
}

/** Live repost count for a post. */
export async function countReposts(postId: string): Promise<number> {
  const row = await one<{ count: number }>(
    `select count(*)::int as count from reposts where post_id = $1::uuid and public.can_view_published_post(post_id,$2::uuid) and public.can_view_author_content(user_id,$2::uuid)`,
    [postId,await currentViewer()],
  );
  return row?.count ?? 0;
}
