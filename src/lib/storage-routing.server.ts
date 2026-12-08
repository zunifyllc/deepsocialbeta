import { getStorageCredential } from "./storage-resource.server";
import { storageTokenKey } from "./storage-resource.types";
import { q, one } from "./neon/core.server";
import { withTransaction } from "./neon.server";

function previewEnabled(): boolean {
  return process.env["VERCEL_ENV"] === "preview" && process.env["RESOURCE_STORAGE_SWITCH_ENABLED"] === "true";
}
export function canSwitchStorage(userId: string): boolean {
  return previewEnabled() && Boolean(process.env["ADMIN_BOOTSTRAP_USER_ID"]) && userId === process.env["ADMIN_BOOTSTRAP_USER_ID"];
}
export function callbackOrigin(): string {
  const origin = process.env["RESOURCE_STORAGE_CALLBACK_ORIGIN"];
  if (!origin) throw new Error("Missing callback origin");
  const parsed = new URL(origin);
  if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.pathname !== "/" || parsed.search || parsed.hash) throw new Error("Invalid callback origin");
  return parsed.origin;
}
export async function getActiveStorageSlot(): Promise<number> {
  if (!previewEnabled()) return 1;
  const row = await one<{active_slot:number}>("select active_slot from public.storage_routing_state where singleton=true");
  if (!row) throw new Error("Storage routing unavailable");
  storageTokenKey(row.active_slot);
  return row.active_slot;
}
export async function getSwitchState() {
  const row = await one<{active_slot:number;version:number}>("select active_slot,version from public.storage_routing_state where singleton=true");
  const history = await q<{version:number;from_slot:number;to_slot:number;switched_at:string}>("select version,from_slot,to_slot,switched_at from public.storage_switch_history order by version desc limit 20");
  return {activeSlot:row?.active_slot ?? 1,version:row?.version ?? 0,history};
}
export async function boundStorageCredential(slot:number) {
  const credential = getStorageCredential(slot);
  const binding = await one<{app_id:string}>("select app_id from public.storage_slot_bindings where slot=$1",[slot]);
  if (binding && binding.app_id !== credential.appId) throw new Error("Storage identity changed");
  if (slot !== 1 && !binding) throw new Error("Storage slot has not been bound");
  return credential;
}
export async function authorizeStorageUpload(slot:number):Promise<string> {
  if (slot !== await getActiveStorageSlot()) throw new Error("Storage changed; retry upload");
  if (!previewEnabled() && slot===1) return getStorageCredential(1).appId;
  return (await boundStorageCredential(slot)).appId;
}
export async function validateStorageCallback(slot:number, metadataSlot:number|undefined, metadataAppId:string|undefined) {
  const credential = slot===1 && !previewEnabled() ? getStorageCredential(1) : await boundStorageCredential(slot);
  if ((metadataSlot??1)!==slot || (metadataAppId ? metadataAppId!==credential.appId : slot!==1)) throw new Error("Callback storage identity mismatch");
}
export async function switchStorageSlot(actorId:string,target:number,version:number) {
  if (!canSwitchStorage(actorId)) throw new Error("Storage activation is locked");
  callbackOrigin();
  const primary = getStorageCredential(1);
  const next = getStorageCredential(target);
  const { inspectResource } = await import("./resource-monitoring.server");
  const reading = await inspectResource("storage",target);
  if (!reading.connected || reading.usedBytes===null || reading.limitBytes===null || reading.limitBytes<=0 || reading.usedBytes/reading.limitBytes>=0.85) throw new Error("Target shared quota not verified or too high");
  return withTransaction(async client=>{
    const state = (await client.query<{active_slot:number;version:number}>("select active_slot,version from public.storage_routing_state where singleton=true for update")).rows[0];
    if (!state || state.version!==version || state.active_slot===target) throw new Error("Storage state changed");
    for (const [slot,appId] of [[1,primary.appId],[target,next.appId]] as const) {
      await client.query("insert into public.storage_slot_bindings(slot,app_id) values($1,$2) on conflict(slot) do nothing",[slot,appId]);
      const bound = (await client.query<{app_id:string}>("select app_id from public.storage_slot_bindings where slot=$1",[slot])).rows[0];
      if (bound?.app_id!==appId) throw new Error("Storage identity mismatch");
    }
    await client.query("update public.storage_routing_state set active_slot=$1,version=version+1,updated_at=now() where singleton=true",[target]);
    await client.query("insert into public.storage_switch_history(version,from_slot,to_slot,actor_id) values($1,$2,$3,$4::uuid)",[version+1,state.active_slot,target,actorId]);
    return {activeSlot:target,version:version+1};
  });
}
