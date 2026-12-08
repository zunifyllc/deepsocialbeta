import { test } from "node:test";
import assert from "node:assert/strict";
import { graphValue, historyDays, preferredMetric, standbyDailySlots } from "../src/lib/resource-usage-graph";
import type { ResourceReading } from "../src/lib/resource-monitoring.types";
const r:ResourceReading={checkedAt:"2026-12-08T03:00:00Z",status:"healthy",usedBytes:25,limitBytes:100,appBytes:1048576,databaseBytes:null,schemaMissing:[],connected:true,note:""};
test("real usage, unknown and zero remain distinct",()=>{
  assert.equal(graphValue(r,"capacity"),25);assert.equal(graphValue(r,"app"),1);
  assert.equal(graphValue({...r,usedBytes:0},"capacity"),0);
  assert.equal(graphValue({...r,limitBytes:null},"capacity"),null);
  assert.equal(graphValue({...r,status:"error"},"app"),null);
  assert.equal(preferredMetric("storage",[r]),"app");
  assert.equal(preferredMetric("database",[{...r,limitBytes:null}]),"sql");
});
test("30 UTC days preserve gaps and select latest daily measurement",()=>{
  const days=historyDays([r,{...r,checkedAt:"2026-12-08T04:00:00Z",usedBytes:50}],"capacity",Date.parse("2026-12-08T12:00:00Z"));
  assert.equal(days.length,30);assert.equal(days.filter(x=>x.value!==null).length,1);assert.equal(days.at(-1)?.value,50);assert.equal(days[0]?.value,null);
});
test("five rotating daily groups cover standby slots exactly once",()=>{
 const slots=Array.from({length:5},(_,i)=>standbyDailySlots(i*86400000)).flat();
 assert.deepEqual(slots,Array.from({length:20},(_,i)=>i+2));
});
