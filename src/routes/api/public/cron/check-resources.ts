import { createFileRoute } from "@tanstack/react-router";
import { timingSafeEqual } from "node:crypto";

function authorized(request: Request): boolean {
  const secret = process.env["CRON_SECRET"];
  if (!secret) return false;
  const expected = Buffer.from(secret);
  const supplied = Buffer.from(request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "");
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

async function run(request: Request): Promise<Response> {
  const headers = { "Cache-Control": "no-store" };
  if (!authorized(request)) return new Response("Unauthorized", { status: 401, headers });
  try {
    const monitoring = await import("@/lib/resource-monitoring.server");
    const results = await Promise.all((["database","storage"] as const).map(async kind => {
      const inventory = await monitoring.listResourceSlots();
      const slot = inventory.slots.find(r => r.kind === kind && r.active)?.slot ?? 1;
      if (!inventory.slots.some(r => r.kind === kind && r.slot === slot && r.configured)) return { kind, saved: false, status: "not-configured" };
      const history = await monitoring.getResourceHistory(kind, slot);
      const last = history.readings[0];
      if (last && last.checkedAt.slice(0,10) === new Date().toISOString().slice(0,10) && last.status !== "error" && last.status !== "unknown") return { kind, saved: true, status: last.status };
      const reading = await monitoring.inspectResource(kind, slot);
      const saved = await monitoring.recordResourceReading(kind, slot, reading);
      return { kind, saved, status: reading.status };
    }));
    const ok = results.every(r => r.saved && r.status !== "error" && r.status !== "unknown");
    return Response.json({ ok, results }, { status: ok ? 200 : 503, headers });
  } catch {
    return Response.json({ ok:false }, { status:500, headers });
  }
}

export const Route = createFileRoute("/api/public/cron/check-resources")({
  staticData: { sitemap: false },
  server: { handlers: { GET: ({ request }) => run(request), POST: ({ request }) => run(request) } },
});
