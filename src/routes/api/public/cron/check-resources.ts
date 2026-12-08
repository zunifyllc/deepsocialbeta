import { createFileRoute } from "@tanstack/react-router";
import { timingSafeEqual } from "node:crypto";
import { standbyDailySlots } from "@/lib/resource-usage-graph";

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
      const inventory = monitoring.listResourceSlots();
      if (!inventory.slots.some(r => r.kind === kind && r.slot === 1 && r.configured)) return { kind, saved: false, status: "not-configured" };
      const history = await monitoring.getResourceHistory(kind, 1);
      const last = history.readings[0];
      if (last && last.checkedAt.slice(0,10) === new Date().toISOString().slice(0,10) && last.status !== "error" && last.status !== "unknown") return { kind, saved: true, status: last.status };
      const reading = await monitoring.inspectResource(kind, 1);
      const saved = await monitoring.recordResourceReading(kind, 1, reading);
      return { kind, saved, status: reading.status };
    }));
    const inventory=monitoring.listResourceSlots();
    const selected=new Set(standbyDailySlots());
    const standby=inventory.slots.filter(r=>r.configured && selected.has(r.slot));
    const standbyResults=await Promise.all(standby.map(async r=>{
      const history=await monitoring.getResourceHistory(r.kind,r.slot);
      const last=history.readings[0];
      if(last && last.checkedAt.slice(0,10)===new Date().toISOString().slice(0,10) && last.status!=="error" && last.status!=="unknown") return {kind:r.kind,slot:r.slot,saved:true,status:last.status};
      const reading=await monitoring.inspectResource(r.kind,r.slot,true);
      const saved=await monitoring.recordResourceReading(r.kind,r.slot,reading);
      return {kind:r.kind,slot:r.slot,saved,status:reading.status};
    }));
    const ok = results.every(r => r.saved && r.status !== "error" && r.status !== "unknown");
    return Response.json({ ok, results, standbyResults }, { status: ok ? 200 : 503, headers });
  } catch {
    return Response.json({ ok:false }, { status:500, headers });
  }
}

export const Route = createFileRoute("/api/public/cron/check-resources")({
  staticData: { sitemap: false },
  server: { handlers: { GET: ({ request }) => run(request), POST: ({ request }) => run(request) } },
});
