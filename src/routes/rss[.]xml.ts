import { createFileRoute } from "@tanstack/react-router";
import { SITE_URL } from "@/lib/site";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const Route = createFileRoute("/rss.xml")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async () => {
        const base = (SITE_URL || "https://deepsocial.zunify.site").replace(/\/+$/, "");
        const { q } = await import("@/lib/neon/core.server");
        let rows: Array<Record<string, unknown>> = [];
        try {
          rows = await q<Record<string, unknown>>(
            `select po.*, pr.username as author_username,
              to_char(coalesce(po.updated_at, po.created_at) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as updated_iso
             from public.posts po
             inner join public.profiles pr on pr.id = po.author_id
             where po.status = 'published'
               and po.parent_post_id is null
               and pr.username !~* '^qa[a-f0-9]{10,}$'
             order by po.created_at desc, po.id asc
             limit 30`
          );
        } catch (err) {
          console.error("rss.xml query failed:", err);
        }

        const items = rows
          .map((row) => {
            const id = String(row["id"] ?? "");
            const username = String(row["author_username"] ?? "member");
            const rawText = String(row["content"] ?? row["body"] ?? row["text"] ?? "").replace(/\s+/g, " ").trim();
            const title = rawText ? (rawText.length > 90 ? rawText.slice(0, 87) + "..." : rawText) : `Post by @${username}`;
            const desc = rawText || `Latest public post by @${username} on DeepSocial.`;
            const link = `${base}/post/${encodeURIComponent(id)}`;
            const dt = row["updated_iso"] ? new Date(String(row["updated_iso"])) : new Date();
            const pubDate = Number.isNaN(dt.getTime()) ? new Date().toUTCString() : dt.toUTCString();
            return (
              `<item><title>${esc(title)}</title><link>${link}</link><guid isPermaLink="true">${link}</guid>` +
              `<pubDate>${pubDate}</pubDate><description>${esc(desc.slice(0, 300))}</description></item>`
            );
          })
          .join("");

        const lastBuild = rows[0]?.["updated_iso"]
          ? new Date(String(rows[0]["updated_iso"])).toUTCString()
          : new Date().toUTCString();

        const xml =
          `<?xml version="1.0" encoding="UTF-8"?>` +
          `<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>` +
          `<title>DeepSocial — Latest Public Posts</title>` +
          `<link>${base}</link>` +
          `<description>Latest published posts from the DeepSocial community.</description>` +
          `<language>en-us</language>` +
          `<atom:link href="${base}/rss.xml" rel="self" type="application/rss+xml" />` +
          `<lastBuildDate>${lastBuild}</lastBuildDate>` +
          items +
          `</channel></rss>`;

        return new Response(xml, {
          headers: {
            "Content-Type": "application/rss+xml; charset=utf-8",
            "Cache-Control": "public, max-age=300, s-maxage=1800, stale-while-revalidate=86400",
          },
        });
      },
    },
  },
});
