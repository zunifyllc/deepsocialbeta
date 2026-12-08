import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { NEON_EXPECTED_TABLES } from "./neon.server";
import { capacityStatus, type ResourceKind, type ResourceReading, type ResourceSlot } from "./resource-monitoring.types";

const suffix = (slot: number) => String(slot).padStart(2, "0");
function credential(kind: ResourceKind, slot: number): string | undefined {
  if (kind === "database") return slot === 1 ? process.env["DATABASE_URL"] : process.env["DATABASE_URL_" + suffix(slot)];
  return slot === 1 ? process.env["UPLOADTHING_TOKEN"] : process.env["UPLOADTHING_TOKEN_" + suffix(slot)];
}

export function listResourceSlots(): { slots: ResourceSlot[]; authConfigured: boolean } {
  const slots: ResourceSlot[] = [];
  for (const kind of ["database", "storage"] as const) {
    for (let slot = 1; slot <= 21; slot++) {
      slots.push({ kind, slot, configured: Boolean(credential(kind, slot)), active: slot === 1 });
    }
  }
  return { slots, authConfigured: Boolean(process.env["NEON_AUTH_BASE_URL"] && process.env["NEON_AUTH_COOKIE_SECRET"]) };
}

const bytes = z.number().finite().nonnegative();
const usageSchema = z.object({ totalBytes: bytes, appTotalBytes: bytes, limitBytes: bytes.positive() });
const tokenSchema = z.object({ apiKey: z.string().min(1), appId: z.string().min(1) });
const projectSchema = z.object({ project: z.object({ branch_logical_size_limit_bytes: bytes.positive() }) });
const branchSchema = z.object({ branch: z.object({ logical_size: bytes, project_id: z.string() }) });

async function json(url: string, init: RequestInit): Promise<unknown> {
  const response = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error("Provider request failed");
  return response.json();
}

export async function inspectResource(kind: ResourceKind, slot: number, providerOnly = false): Promise<ResourceReading> {
  const reading: ResourceReading = {
    status: "unknown", checkedAt: new Date().toISOString(), usedBytes: null, limitBytes: null,
    appBytes: null, databaseBytes: null, schemaMissing: [], connected: false, note: "Not configured",
  };
  const secret = credential(kind, slot);
  if (!secret) return reading;
  try {
    if (kind === "storage") {
      const token = tokenSchema.parse(JSON.parse(Buffer.from(secret, "base64").toString("utf8")));
      const usage = usageSchema.parse(await json("https://api.uploadthing.com/v6/getUsageInfo", {
        method: "POST",
        headers: { "x-uploadthing-api-key": token.apiKey, "content-type": "application/json" },
        body: "{}",
      }));
      reading.connected = true;
      reading.usedBytes = usage.totalBytes;
      reading.limitBytes = usage.limitBytes;
      reading.appBytes = usage.appTotalBytes;
      reading.note = "Provider-reported total usage; apps may share this quota. Another app is not necessarily additional capacity.";
    } else {
      const url = new URL(secret);
      if (!["postgresql:", "postgres:"].includes(url.protocol) || !url.hostname.endsWith(".neon.tech")) throw new Error("Invalid Neon URL");
      if (!providerOnly) {
      const sql = neon(secret);
      const rows = await sql.query("select pg_database_size(current_database())::text as bytes, array(select tablename::text from pg_tables where schemaname = 'public') as tables", [], { fetchOptions: { signal: AbortSignal.timeout(8000) } });
      const row = rows[0];
      if (!row) throw new Error("No database response");
      const dbBytes = Number(row["bytes"]);
      if (!Number.isSafeInteger(dbBytes) || dbBytes < 0 || !Array.isArray(row["tables"])) throw new Error("Invalid database metrics");
      reading.connected = true;
      reading.databaseBytes = dbBytes;
      const tables = row["tables"] as unknown[];
      reading.schemaMissing = NEON_EXPECTED_TABLES.filter((name) => !tables.includes(name));
      reading.note = "SQL database size measured. Provider branch quota unknown until project and branch IDs and API key are configured.";
      } else {
        reading.note = "Provider-only standby check; SQL connectivity and schema were not checked.";
      }
      const key = process.env["NEON_API_KEY"];
      const project = process.env["NEON_PROJECT_ID_" + suffix(slot)];
      const branch = process.env["NEON_BRANCH_ID_" + suffix(slot)];
      if (key && project && branch && /^[a-z0-9-]+$/.test(project) && /^br-[a-z0-9-]+$/.test(branch)) {
        try {
          const headers = { Authorization: "Bearer " + key };
          const root = "https://console.neon.tech/api/v2/projects/" + project;
          const [p, b] = await Promise.all([json(root, { headers }), json(root + "/branches/" + branch, { headers })]);
          const pp = projectSchema.parse(p).project;
          const bb = branchSchema.parse(b).branch;
          if (bb.project_id !== project) throw new Error("Branch mismatch");
          reading.usedBytes = bb.logical_size;
          reading.limitBytes = pp.branch_logical_size_limit_bytes;
          reading.note = "Provider branch logical size and limit. Organization-wide quotas are separate." + (providerOnly ? " SQL connectivity and schema not checked." : "");
        } catch {
          reading.note = (providerOnly ? "Standby provider quota check unavailable." : "SQL reachable; provider quota check unavailable.") + " No capacity recommendation can be verified.";
        }
      }
    }
    reading.status = capacityStatus(reading.usedBytes, reading.limitBytes);
    if (reading.schemaMissing.length) reading.note += " Required tables missing; not ready for routing.";
    return reading;
  } catch {
    return { ...reading, status: "error", note: "Connection or usage check failed. Check deployment configuration and provider dashboard." };
  }
}

/** One bounded snapshot per slot per UTC day, updated only by authenticated checks.
 * History is intentionally separate from provider polling and contains no credentials.
 */
export async function recordResourceReading(kind: ResourceKind, slot: number, reading: ResourceReading): Promise<boolean> {
  try {
    const { q } = await import("./neon/core.server");
    await q(`insert into public.resource_usage_snapshots(kind,slot,bucket,checked_at,reading)
      values ($1,$2,date_trunc('day',now(),'UTC'),$3::timestamptz,$4::jsonb)
      on conflict(kind,slot,bucket) do update set checked_at=excluded.checked_at,reading=excluded.reading
      where resource_usage_snapshots.checked_at <= excluded.checked_at`,
      [kind,slot,reading.checkedAt,JSON.stringify(reading)]);
    return true;
  } catch {
    return false;
  }
}

export async function getResourceHistory(kind: ResourceKind, slot: number): Promise<{available:boolean;readings:ResourceReading[]}> {
  try {
    const { q } = await import("./neon/core.server");
    const rows = await q<{reading:ResourceReading}>(`select reading from public.resource_usage_snapshots
      where kind=$1 and slot=$2 order by bucket desc limit 30`,[kind,slot]);
    return { available:true, readings:rows.map(r=>r.reading) };
  } catch {
    return { available:false, readings:[] };
  }
}

/** All graphs from a single bounded control-database query. No provider calls. */
export async function getAllResourceHistory(kind: ResourceKind): Promise<{available:boolean;slots:{slot:number;readings:ResourceReading[]}[]}> {
  try {
    const { q } = await import("./neon/core.server");
    const rows = await q<{slot:number;reading:ResourceReading}>(`select slot,reading from (
      select slot,reading,bucket,row_number() over(partition by slot order by bucket desc) as rn
      from public.resource_usage_snapshots where kind=$1
    ) ranked where rn<=30 order by slot,bucket desc`,[kind]);
    return {available:true,slots:Array.from({length:21},(_,i)=>({slot:i+1,readings:rows.filter(r=>r.slot===i+1).map(r=>r.reading)}))};
  } catch { return {available:false,slots:[]}; }
}
