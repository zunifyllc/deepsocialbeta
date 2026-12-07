import { test } from "node:test";
import assert from "node:assert/strict";
import { capacityStatus } from "../src/lib/resource-monitoring.types";
test("capacity boundaries and invalid metrics", () => {
  const cases = [[0,"healthy"],[69,"healthy"],[70,"warning"],[79,"warning"],[80,"high"],[84,"high"],[85,"switch-recommended"],[94,"switch-recommended"],[95,"critical"],[99,"critical"],[100,"full"],[110,"full"]] as const;
  for (const [used,expected] of cases) assert.equal(capacityStatus(used,100),expected);
  assert.equal(capacityStatus(null,100),"unknown");
  assert.equal(capacityStatus(50,null),"unknown");
  assert.equal(capacityStatus(50,0),"unknown");
  assert.equal(capacityStatus(-1,100),"unknown");
  assert.equal(capacityStatus(NaN,100),"unknown");
});
