import {test} from "node:test";
import assert from "node:assert/strict";
import {isDeepSocialTeam,platformIdentityLabel} from "../src/lib/platform-identity";
test("both designated verified profiles receive team identity",()=>{
 assert.equal(isDeepSocialTeam("0c103887-61d1-4c2b-ade8-9746916e9b77",true),true);
 assert.equal(isDeepSocialTeam("8c59dd82-6f4b-4d21-847f-200086f68795",true),true);
});
test("unknown and unverified accounts never receive team identity",()=>{
 assert.equal(isDeepSocialTeam("edf5d867-ef0c-4835-9cd6-54088452b143",true),false);
 assert.equal(isDeepSocialTeam("0c103887-61d1-4c2b-ade8-9746916e9b77",false),false);
 assert.equal(isDeepSocialTeam("8c59dd82-6f4b-4d21-847f-200086f68795",undefined),false);
});

test("only designated verified platform accounts have green identity",()=>{
 assert.equal(platformIdentityLabel("8838657d-cae4-4bdd-9a39-31432497492e",true),"Official DeepSocial");
 assert.equal(platformIdentityLabel("a62e9045-5c1c-4950-aa84-0bedd63a0ed2",true),"Official DeepSocial Support");
 assert.equal(platformIdentityLabel("620c8c23-5acd-4163-bda6-5467c5a5208c",true),"Official Zunify LLC");
 assert.equal(platformIdentityLabel("620c8c23-5acd-4163-bda6-5467c5a5208c",false),null);
 assert.equal(platformIdentityLabel("toString",true),null);
 assert.equal(platformIdentityLabel("edf5d867-ef0c-4835-9cd6-54088452b143",true),null);
});
