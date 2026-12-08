import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAuth } from "@/lib/auth-middleware";

async function assertResourceAdmin(userId: string) {
  const { hasAdminRole } = await import("./neon/features.server");
  if (!(await hasAdminRole(userId))) throw new Response("Forbidden", { status: 403 });
}

export const getResourceSlots = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    await assertResourceAdmin(context.userId);
    return (await import("./resource-monitoring.server")).listResourceSlots();
  });

export const checkResourceSlot = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input) => z.object({ kind: z.enum(["database", "storage"]), slot: z.number().int().min(1).max(21) }).parse(input))
  .handler(async ({ context, data }) => {
    await assertResourceAdmin(context.userId);
    const monitoring = await import("./resource-monitoring.server");
    const reading = await monitoring.inspectResource(data.kind, data.slot);
    const saved = await monitoring.recordResourceReading(data.kind, data.slot, reading);
    return { reading, saved };
  });

export const getResourceUsageHistory = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .validator((input) => z.object({ kind: z.enum(["database", "storage"]), slot: z.number().int().min(1).max(21) }).parse(input))
  .handler(async ({ context, data }) => {
    await assertResourceAdmin(context.userId);
    return (await import("./resource-monitoring.server")).getResourceHistory(data.kind, data.slot);
  });

export const getUploadStorageSlot = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async () => {
    const { getActiveStorageSlot } = await import("./storage-routing.server");
    return getActiveStorageSlot();
  });

export const getStorageSwitchState = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({context}) => {
    await assertResourceAdmin(context.userId);
    const { getSwitchState, canSwitchStorage } = await import("./storage-routing.server");
    return { ...await getSwitchState(), canSwitch: canSwitchStorage(context.userId) };
  });

export const activateStorageSlot = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator(input=>z.object({slot:z.number().int().min(1).max(21),version:z.number().int().nonnegative(),confirmation:z.literal("SWITCH STORAGE")}).parse(input))
  .handler(async ({context,data}) => {
    await assertResourceAdmin(context.userId);
    return (await import("./storage-routing.server")).switchStorageSlot(context.userId,data.slot,data.version);
  });
