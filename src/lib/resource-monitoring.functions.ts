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

export const getResourceGraphHistory = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .validator(input => z.object({kind:z.enum(["database","storage"])}).parse(input))
  .handler(async ({context,data}) => {
    await assertResourceAdmin(context.userId);
    return (await import("./resource-monitoring.server")).getAllResourceHistory(data.kind);
  });

/** Bounded admin-requested batches use provider-only checks on standby databases. */
export const refreshResourceGraphs = createServerFn({method:"POST"})
  .middleware([requireAuth])
  .validator(input=>z.object({kind:z.enum(["database","storage"]),slots:z.array(z.number().int().min(1).max(21)).min(1).max(3)}).parse(input))
  .handler(async ({context,data})=>{
    await assertResourceAdmin(context.userId);
    const monitoring=await import("./resource-monitoring.server");
    const slots=monitoring.listResourceSlots().slots;
    return Promise.all([...new Set(data.slots)].map(async slot=>{
      if (!slots.some(r=>r.kind===data.kind && r.slot===slot && r.configured)) return {slot,saved:false,status:"not-configured"};
      const reading=await monitoring.inspectResource(data.kind,slot,slot!==1);
      const saved=await monitoring.recordResourceReading(data.kind,slot,reading);
      return {slot,saved,status:reading.status};
    }));
  });
