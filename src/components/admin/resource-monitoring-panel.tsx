import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { checkResourceSlot, getResourceSlots, getResourceUsageHistory, getResourceGraphHistory, refreshResourceGraphs } from "@/lib/resource-monitoring.functions";
import { ResourceUsageGraph } from "./resource-usage-graph";
import type { ResourceKind, ResourceReading } from "@/lib/resource-monitoring.types";

const size = (value: number | null) => value === null ? "Unknown" : (value / 1048576).toFixed(1) + " MiB";

export function ResourceMonitoringPanel() {
  const [kind, setKind] = useState<ResourceKind>("database");
  const [slot, setSlot] = useState(1);
  const queryClient = useQueryClient();
  const loadHistory = useServerFn(getResourceUsageHistory);
  const list = useServerFn(getResourceSlots);
  const inspect = useServerFn(checkResourceSlot);
  const inventory = useQuery({ queryKey: ["resource-inventory"], queryFn: () => list({}), staleTime: 60_000 });
  const loadGraphs=useServerFn(getResourceGraphHistory);
  const refreshGraphs=useServerFn(refreshResourceGraphs);
  const [batch,setBatch]=useState<{kind:ResourceKind;done:number;total:number;failed:number}|null>(null);
  const graphs=useQuery({queryKey:["resource-graphs",kind],queryFn:()=>loadGraphs({data:{kind}}),staleTime:60_000,retry:false});
  async function refreshAll() {
    const currentKind=kind;
    const slots=inventory.data?.slots.filter(r=>r.kind===currentKind && r.configured).map(r=>r.slot) ?? [];
    if(!slots.length || (batch && batch.done<batch.total)) return;
    let done=0,failed=0;
    setBatch({kind:currentKind,done,total:slots.length,failed});
    try {
      for(let i=0;i<slots.length;i+=3) {
        const group=slots.slice(i,i+3);
        try {
          const results=await refreshGraphs({data:{kind:currentKind,slots:group}});
          failed+=results.filter(r=>!r.saved||r.status==="unknown"||r.status==="error"||r.status==="not-configured").length;
        } catch {failed+=group.length;}
        done+=group.length;
        setBatch({kind:currentKind,done,total:slots.length,failed});
        void queryClient.invalidateQueries({queryKey:["resource-graphs",currentKind]});
      }
    } finally {
      void queryClient.invalidateQueries({queryKey:["resource-history",currentKind]});
      setBatch({kind:currentKind,done,total:slots.length,failed});
    }
  }
  const running=batch!==null && batch.done<batch.total;
  const selected = inventory.data?.slots.find((r) => r.kind === kind && r.slot === slot);
  const history = useQuery({
    queryKey: ["resource-history", kind, slot],
    queryFn: () => loadHistory({ data: { kind, slot } }),
    enabled: selected?.configured === true,
    staleTime: 60_000,
    retry: false,
  });
  const measurement = useQuery({
    queryKey: ["resource-measurement", kind, slot],
    queryFn: async () => {
      const result = await inspect({ data: { kind, slot } });
      void queryClient.invalidateQueries({ queryKey: ["resource-history", kind, slot] });
      void queryClient.invalidateQueries({ queryKey: ["resource-graphs",kind] });
      return result;
    },
    enabled: false,
    retry: false,
    staleTime: 60_000,
  });
  const m: ResourceReading | undefined = measurement.data?.reading ?? history.data?.readings[0];
  const old = m ? Date.now() - Date.parse(m.checkedAt) > 24 * 60 * 60 * 1000 : false;
  const alert = m && !old && ["warning","high","switch-recommended","critical","full","error"].includes(m.status);
  const pct = m?.usedBytes != null && m.limitBytes != null && m.limitBytes > 0 ? m.usedBytes / m.limitBytes * 100 : null;
  const prefix = kind === "database" ? "DB" : "ST";
  return (
    <section className="space-y-4 p-4" aria-label="Resource monitoring">
      <h2 className="text-lg font-bold">Resource management</h2>
      <p className="text-sm text-muted-foreground">21 database and 21 storage slots. Existing traffic stays on DB-01 and ST-01. Monitoring only: switching is locked until resource-aware routing and historical data access are verified.</p>
      {inventory.isError && <p role="alert" className="text-destructive">Resource inventory could not be loaded.</p>}
      {inventory.isLoading && <p>Loading resource inventory…</p>}
      {inventory.data && <>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl border p-3">Databases: {inventory.data.slots.filter((r) => r.kind === "database" && r.configured).length}/21 configured</div>
          <div className="rounded-xl border p-3">Storage: {inventory.data.slots.filter((r) => r.kind === "storage" && r.configured).length}/21 configured</div>
          <div className="col-span-2 rounded-xl border p-3">Central Neon Auth: {inventory.data.authConfigured ? "Configured (not a health check)" : "Configuration missing"}</div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant={kind === "database" ? "default" : "outline"} onClick={() => { setKind("database"); setSlot(1); }}>Databases</Button>
          <Button size="sm" variant={kind === "storage" ? "default" : "outline"} onClick={() => { setKind("storage"); setSlot(1); }}>Storage</Button>
          <Button size="sm" variant="outline" onClick={() => void inventory.refetch()}>Refresh inventory</Button>
          <Button size="sm" variant="outline" disabled={running} onClick={()=>void refreshAll()}> {running ? "Refreshing…" : "Refresh all "+kind+" graphs"}</Button>
        </div>
        {batch && <p role="status" className="text-xs">{batch.kind}: {batch.done}/{batch.total} checked; {batch.failed} unavailable or unsaved.</p>}
        {graphs.isError || graphs.data?.available===false ? <p role="alert" className="text-sm text-destructive">Graph history unavailable.</p> : null}
        <p className="text-xs text-muted-foreground">30-day graphs. Primary resources checked daily; standby slots rotate every five days. Missing measurements are gaps. Storage graphs show individual app bytes; shared quota is shown separately.</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {inventory.data.slots.filter((r) => r.kind === kind).map((r) => <button type="button" key={r.slot} aria-pressed={r.slot === slot} onClick={() => setSlot(r.slot)} className={"rounded-lg border p-2 text-left text-sm " + (r.slot === slot ? "border-primary" : "")}>
            <strong>{prefix}-{String(r.slot).padStart(2, "0")}</strong>
            <span className="block text-xs text-muted-foreground mb-2">{!r.configured ? "Not configured" : r.active ? "Primary" : "Configured · standby"}</span>
            <ResourceUsageGraph kind={kind} readings={graphs.data?.slots.find(s=>s.slot===r.slot)?.readings??[]} compact/>
          </button>)}
        </div>
        <div className="space-y-3 rounded-xl border p-3">
          <h3 className="font-semibold">{prefix}-{String(slot).padStart(2, "0")} capacity</h3>
          <Button disabled={!selected?.configured || measurement.isFetching} onClick={() => void measurement.refetch()}>{measurement.isFetching ? "Checking…" : "Check connection & usage"}</Button>
          {!selected?.configured && <p className="text-sm text-muted-foreground">Add the server-only credential in deployment settings to configure this slot.</p>}
          {measurement.isError && <p role="alert" className="text-destructive">Check failed. No usage estimate is available.</p>}
          {measurement.data?.saved === false && <p role="alert" className="text-destructive">Measurement was not saved. Check monitoring migration and control database.</p>}
          {m && !measurement.isError && <div className="space-y-2 text-sm">
            {old && <p role="alert">Measurement older than 24 hours. Refresh before acting.</p>}
            {alert && <p role="alert" className="font-semibold text-destructive">Capacity alert: {m.status.replaceAll("-", " ")}. {kind === "storage" ? "Verify shared quota before considering a new app." : "Check provider-wide quota and prepare a verified target."} No automatic switching.</p>}
            <p>Connection: {m.connected ? "Reachable" : "Not verified"} · Status: <strong>{m.status.replaceAll("-", " ")}</strong></p>
            <p>Provider usage: {size(m.usedBytes)} / {size(m.limitBytes)}</p>
            {pct !== null && <><progress className="w-full" max={100} value={Math.min(100, pct)} aria-label="Capacity usage" /><p>{pct.toFixed(1)}% used</p></>}
            {m.databaseBytes !== null && <p>SQL database size: {size(m.databaseBytes)}</p>}
            {m.appBytes !== null && <p>App-only storage: {size(m.appBytes)}</p>}
            {m.schemaMissing.length > 0 && <p role="alert">Missing baseline tables: {m.schemaMissing.join(", ")}</p>}
            <p>{m.note}</p>
            <p className="text-muted-foreground">Checked: {new Date(m.checkedAt).toLocaleString()}</p>
          </div>}
          <h4 className="font-semibold">30-day usage graphs</h4>
          <ResourceUsageGraph kind={kind} metric="capacity" readings={history.data?.readings??[]}/>
          <ResourceUsageGraph kind={kind} metric={kind==="storage"?"app":"sql"} readings={history.data?.readings??[]}/>
          {kind==="storage" && <p className="text-xs text-muted-foreground">Shared quota can be identical across apps. Do not add the percentages together.</p>}
          <h4 className="font-semibold">Usage history (latest 30 daily snapshots)</h4>
          {history.isError || history.data?.available === false ? <p className="text-sm text-muted-foreground">History unavailable; monitoring migration may be required.</p> : history.isLoading ? <p className="text-sm">Loading history…</p> : !history.data?.readings.length ? <p className="text-sm text-muted-foreground">No saved checks yet.</p> : <ul className="divide-y text-xs">{history.data.readings.map(r => <li key={r.checkedAt} className="flex flex-wrap justify-between gap-2 py-2"><span>{new Date(r.checkedAt).toLocaleString()}</span><span>{size(r.usedBytes)} / {size(r.limitBytes)} · {r.status.replaceAll("-", " ")}</span></li>)}</ul>}
          <p className="text-xs text-muted-foreground">Thresholds: 70% warning, 80% high, 85% switch recommended, 95% critical, 100% full. No automatic switching or upgrades.</p>
        </div>
      </>}
    </section>
  );
}
