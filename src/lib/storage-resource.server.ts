import { storageTokenKey, assertStorageOwnership } from "./storage-resource.types";

export type StorageToken = { apiKey: string; appId: string; regions: string[] };

export function parseUploadThingToken(value: string | undefined): StorageToken | null {
  if (!value || !/^[A-Za-z0-9+/_=-]+$/.test(value)) return null;
  try {
    const parsed: unknown = JSON.parse(Buffer.from(value, "base64").toString("utf8"));
    if (!parsed || typeof parsed !== "object") return null;
    const token = parsed as Record<string, unknown>;
    const apiKey = token["apiKey"], appId = token["appId"], regions = token["regions"];
    if (typeof apiKey !== "string" || !apiKey || typeof appId !== "string" || !appId ||
        !Array.isArray(regions) || !regions.length || !regions.every(region => typeof region === "string" && region.length > 0)) return null;
    return { apiKey, appId, regions };
  } catch {
    return null;
  }
}

/** Never silently fall back to another app for an existing media object. */
export function getStorageCredential(slot: number, expectedAppId?: string | null): { token: string; appId: string } {
  const token = process.env[storageTokenKey(slot)];
  const parsed = parseUploadThingToken(token);
  if (!token || !parsed) throw new Error("Storage resource is not configured");
  if (expectedAppId !== undefined) assertStorageOwnership(slot, expectedAppId, parsed.appId);
  return { token, appId: parsed.appId };
}
