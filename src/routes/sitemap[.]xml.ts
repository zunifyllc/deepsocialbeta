import { createFileRoute } from "@tanstack/react-router";
import { getRouterInstance } from "@tanstack/react-start";
import type { AnyRoute, AnyRouter } from "@tanstack/react-router";
import {
  isSitemapRouteIncluded,
  sitemapPathForLocation,
  sitemapStaticPaths,
  sitemapXML,
  type SitemapEntry,
} from "@/lib/sitemap";
import { SITE_URL } from "@/lib/site";

const BASE_URL = SITE_URL;
const MAX_SITEMAP_URLS = 50000;

function routeIdByFullPath(router: AnyRouter, fullPath: string): string | undefined {
  for (const [id, route] of Object.entries(router.routesById)) {
    if (route.fullPath === fullPath) return id;
  }
  return undefined;
}

export const Route = createFileRoute("/sitemap.xml")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async () => {
        if (!BASE_URL) {
          return new Response("Sitemap domain not configured", {
            status: 503,
            headers: { "Cache-Control": "no-store" },
          });
        }
        const router = await getRouterInstance();
        const entries: SitemapEntry[] = sitemapStaticPaths(router).map((path) => ({ path }));

        // Dynamic public content from Neon (the primary database).
        const { q } = await import("@/lib/neon/core.server");
        const pageSize = 1000;

        // Public profiles -> /$username
        const profileRouteId = routeIdByFullPath(router, "/$username");
        const profileRoute = profileRouteId ? (router.routesById as unknown as Record<string, AnyRoute>)[profileRouteId] : undefined;
        if (profileRouteId && isSitemapRouteIncluded(profileRoute)) {
          for (let offset = 0; entries.length < MAX_SITEMAP_URLS; offset += pageSize) {
            const rows = await q<{ username: string; updated_at: string | null }>(
              `select username, to_char(updated_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as updated_at
               from public.profiles
               where username is not null
                 and length(trim(username)) > 0
                 and username !~* '^qa[a-f0-9]{10,}$'
               order by username asc limit $1 offset $2`,
              [pageSize, offset],
            );
            if (rows.length === 0) break;
            for (const row of rows) {
              if (entries.length >= MAX_SITEMAP_URLS) break;
              const location = router.buildLocation({
                to: "/$username",
                params: { username: row.username },
                search: () => ({}),
                hash: "",
              });
              const path = sitemapPathForLocation(router, location, profileRouteId);
              if (path) entries.push(row.updated_at ? { path, lastmod: row.updated_at } : { path });
            }
          }
        }

        // Published posts with valid authors -> /post/$postId
        const postRouteId = routeIdByFullPath(router, "/post/$postId");
        const postRoute = postRouteId ? (router.routesById as unknown as Record<string, AnyRoute>)[postRouteId] : undefined;
        if (postRouteId && isSitemapRouteIncluded(postRoute)) {
          for (let offset = 0; entries.length < MAX_SITEMAP_URLS; offset += pageSize) {
            const rows = await q<{ id: string; updated_at: string | null }>(
              `select po.id, to_char(coalesce(po.updated_at, po.created_at) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as updated_at
               from public.posts po
               inner join public.profiles pr on pr.id = po.author_id
               where po.status = 'published'
                 and po.parent_post_id is null
                 and pr.username !~* '^qa[a-f0-9]{10,}$'
               order by po.created_at desc, po.id asc limit $1 offset $2`,
              [pageSize, offset],
            );
            if (rows.length === 0) break;
            for (const row of rows) {
              if (entries.length >= MAX_SITEMAP_URLS) break;
              const location = router.buildLocation({
                to: "/post/$postId",
                params: { postId: row.id },
                search: () => ({}),
                hash: "",
              });
              const path = sitemapPathForLocation(router, location, postRouteId);
              if (path) entries.push(row.updated_at ? { path, lastmod: row.updated_at } : { path });
            }
          }
        }

        // Active public hashtags -> /explore?hashtag=<tag>
        try {
          const { trendingHashtags } = await import("@/lib/neon/features.server");
          const tags = await trendingHashtags(50, []);
          for (const row of tags) {
            if (entries.length >= MAX_SITEMAP_URLS) break;
            const cleaned = row.hashtag?.trim().replace(/^#/, "");
            if (cleaned && /^[a-z0-9_]{2,50}$/i.test(cleaned)) {
              entries.push({ path: `/explore?hashtag=${encodeURIComponent(cleaned)}` });
            }
          }
        } catch {}

        if (entries.length === 0) {
          return new Response(
            'No pages are included in this sitemap. Check route decisions and ancestor exclusions. Setting "exclude-subtree" on the root excludes the entire site.',
            { status: 404, headers: { "Cache-Control": "no-store" } },
          );
        }
        return new Response(sitemapXML(BASE_URL, entries), {
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=1800, stale-while-revalidate=3600",
          },
        });
      },
    },
  },
});
