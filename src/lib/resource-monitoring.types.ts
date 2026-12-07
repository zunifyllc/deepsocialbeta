export type ResourceKind = "database" | "storage";
export type ResourceSlot = { kind: ResourceKind; slot: number; configured: boolean; active: boolean };
export type ResourceReading = {
  status: "healthy" | "warning" | "high" | "switch-recommended" | "critical" | "full" | "unknown" | "error";
  checkedAt: string;
  usedBytes: number | null;
  limitBytes: number | null;
  appBytes: number | null;
  databaseBytes: number | null;
  schemaMissing: string[];
  connected: boolean;
  note: string;
};

export function capacityStatus(used: number | null, limit: number | null): ResourceReading["status"] {
  if (used === null || limit === null || !Number.isFinite(used) || !Number.isFinite(limit) || used < 0 || limit <= 0) return "unknown";
  const ratio = used / limit;
  if (ratio >= 1) return "full";
  if (ratio >= 0.95) return "critical";
  if (ratio >= 0.85) return "switch-recommended";
  if (ratio >= 0.8) return "high";
  if (ratio >= 0.7) return "warning";
  return "healthy";
}
