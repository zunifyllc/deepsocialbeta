import { graphValue, historyDays, preferredMetric, type GraphMetric } from "@/lib/resource-usage-graph";
import type { ResourceKind, ResourceReading } from "@/lib/resource-monitoring.types";

const label: Record<GraphMetric,string> = { capacity:"Provider quota used (%)", app:"App storage (MiB)", sql:"SQL database size (MiB)" };
const format = (v:number, metric:GraphMetric) => v.toFixed(v===0?0:2)+(metric==="capacity"?"%":" MiB");
export function ResourceUsageGraph({readings,kind,metric:requested,compact=false}:{readings:ResourceReading[];kind:ResourceKind;metric?:GraphMetric;compact?:boolean}) {
  const metric = requested ?? preferredMetric(kind,readings);
  const days = historyDays(readings,metric);
  const observed = days.filter(d=>d.value!==null);
  const max = metric==="capacity" ? Math.max(100,...observed.map(d=>d.value??0)) : Math.max(1,...observed.map(d=>d.value??0));
  const latest = [...readings].sort((a,b)=>Date.parse(b.checkedAt)-Date.parse(a.checkedAt))[0];
  const lastValue = latest ? graphValue(latest,metric) : null;
  const stale = latest ? Date.now()-Date.parse(latest.checkedAt)> 5*86400000 : false;
  const staleSinceDaily = latest && Date.now()-Date.parse(latest.checkedAt)>86400000;
  return <div className="space-y-1 min-w-0">
    <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
      <span className="text-muted-foreground">{label[metric]}</span>
      <strong>{lastValue===null?"Unknown":format(lastValue,metric)}</strong>
    </div>
    <div className={"relative rounded-md border border-border bg-muted/30 px-1 pt-2 "+(compact?"h-16":"h-32")} role="img" aria-label={label[metric]+", past 30 UTC days; "+observed.length+" observed days; missing days not plotted"}>
      {metric==="capacity" && <div className="pointer-events-none absolute inset-x-1 border-t border-dashed border-amber-500/70" style={{bottom:(85/max*100)+"%"}} title="85% switch recommendation"/>}
      {observed.length===0 && <div className="absolute inset-0 flex items-center justify-center text-xs text-muted-foreground">{readings.length?"No verified metric":"Not checked yet"}</div>}
      <div className="relative flex h-full items-end gap-px">
        {days.map(d=><div key={d.day} className="flex h-full flex-1 min-w-0 items-end justify-center" title={d.day+": "+(d.value===null?"No measurement":format(d.value,metric))}>
          {d.value===null ? <div className="h-1 w-full rounded-sm bg-muted-foreground/15"/> : <div className={"w-full rounded-t-sm "+(metric==="capacity"&&d.value>=95?"bg-red-500":metric==="capacity"&&d.value>=85?"bg-orange-500":metric==="capacity"&&d.value>=70?"bg-amber-500":"bg-primary")} style={{height:Math.max(3,d.value/max*100)+"%"}}/>}
        </div>)}
      </div>
    </div>
    <div className="flex justify-between gap-1 text-[10px] text-muted-foreground"><span>{days[0]?.day.slice(5)}</span><span>{observed.length}/30 days measured</span><span>{days.at(-1)?.day.slice(5)}</span></div>
    {!compact && <p className="text-xs text-muted-foreground">Scale: 0–{format(max,metric)} · gaps indicate no measurement. {metric==="capacity"?"Dashed line: 85% threshold.":""}</p>}
    {latest && <p className="text-[10px] text-muted-foreground">Last check: {new Date(latest.checkedAt).toLocaleString()}{stale?" · Older than 5 days":staleSinceDaily?" · Older than 24h":""}</p>}
  </div>;
}
