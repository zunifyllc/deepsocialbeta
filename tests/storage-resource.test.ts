import { test } from "node:test";
import assert from "node:assert/strict";
import { storageTokenKey, assertStorageOwnership } from "../src/lib/storage-resource.types";

test("primary and standby token keys are distinct", () => {
  assert.equal(storageTokenKey(1), "UPLOADTHING_TOKEN");
  assert.equal(storageTokenKey(2), "UPLOADTHING_TOKEN_02");
  assert.equal(storageTokenKey(21), "UPLOADTHING_TOKEN_21");
  for (const slot of [0,22,1.5,NaN]) assert.throws(() => storageTokenKey(slot));
});
test("recorded app identity must match; legacy records stay on slot 01", () => {
  assert.doesNotThrow(() => assertStorageOwnership(1,null,"primary"));
  assert.doesNotThrow(() => assertStorageOwnership(2,"second","second"));
  assert.throws(() => assertStorageOwnership(2,null,"second"));
  assert.throws(() => assertStorageOwnership(1,"original","replacement"));
  assert.throws(() => assertStorageOwnership(1,null,""));
});
