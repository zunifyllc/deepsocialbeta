import type { ResourceKind, ResourceReading } from "./resource-monitoring.types";

export type GraphMetric = "capacity" | "app" | "sql";
export function graphValue(reading: ResourceReading, metric: GraphMetric): number | null {
  if (reading.status === "error") return null;
  const value = metric === "capacity"
    ? reading.usedBytes !== null && reading.limitBytes !== null && reading.limitBytes > 0
      ? reading.usedBytes / reading.limitBytes * 100 : null
    : (metric === "app" ? reading.appBytes : reading.databaseBytes);
  if (value === null || !Number.isFinite(value) || value < 0) return null;
  return metric === "capacity" ? value : value / 1048576;
}
export function historyDays(readings: ResourceReading[], metric: GraphMetric, now: number = Date.now()) {
  const dayMs = 86400000;
  const lastDay = Math.floor(now / dayMs) * dayMs;
  const byDay = new Map<string, ResourceReading>();
  for (const reading of readings) {
    const timestamp = Date.parse(reading.checkedAt);
    if (!Number.isFinite(timestamp) || timestamp > now) continue;
    const day = new Date(timestamp).toISOString().slice(0, 10);
    const existing = byDay.get(day);
    if (!existing || timestamp > Date.parse(existing.checkedAt)) byDay.set(day, reading);
  }
  return Array.from({length:30}, (_,index) => {
    const day = new Date(lastDay - (29-index)*dayMs).toISOString().slice(0,10);
    const reading = byDay.get(day);
    return {day,value: reading ? graphValue(reading,metric) : null};
  });
}
export function preferredMetric(kind: ResourceKind, readings: ResourceReading[]): GraphMetric {
  if (kind === "storage") return "app";
  return readings.some(r => graphValue(r,"capacity") !== null) ? "capacity" : "sql";
}
export function standbyDailySlots(now: number = Date.now()): number[] {
  const group = Math.floor(now/86400000)%5;
  return Array.from({length:4},(_,i)=>2+group*4+i);
}
