import {test} from "node:test";
import assert from "node:assert/strict";
import {isDeepSocialTeam} from "../src/lib/platform-identity";
test("both designated verified profiles receive team identity",()=>{
 assert.equal(isDeepSocialTeam("0c103887-61d1-4c2b-ade8-9746916e9b77",true),true);
 assert.equal(isDeepSocialTeam("8c59dd82-6f4b-4d21-847f-200086f68795",true),true);
});
test("unknown and unverified accounts never receive team identity",()=>{
 assert.equal(isDeepSocialTeam("edf5d867-ef0c-4835-9cd6-54088452b143",true),false);
 assert.equal(isDeepSocialTeam("0c103887-61d1-4c2b-ade8-9746916e9b77",false),false);
 assert.equal(isDeepSocialTeam("8c59dd82-6f4b-4d21-847f-200086f68795",undefined),false);
});
