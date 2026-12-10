import {test} from "node:test";
import assert from "node:assert/strict";
import {ONCLICKA_FEED_SPOTS,ONCLICKA_PUBLISHER_ID,AD_FRAME_ORIGIN,externalBannerUrl,SIDEBAR_SPOT} from "../src/lib/onclicka-banner-document";
import {feedBannerAfter} from "../src/lib/feed-ad-plan";
test("exact five IDs repeat in order, one rectangle every ten rendered posts",()=>{
 assert.deepEqual(ONCLICKA_FEED_SPOTS,["6156644","6156687","6156688","6156692","6156693"]);
 assert.deepEqual([10,20,30,40,50,60,70,80,90,100].map(n=>feedBannerAfter(n)),[...ONCLICKA_FEED_SPOTS,...ONCLICKA_FEED_SPOTS]);
 for(const n of [0,1,5,9,11,15,49,NaN,Infinity,-10])assert.equal(feedBannerAfter(n),null);
 assert.equal(feedBannerAfter(20,20),"6156644");
 assert.equal(feedBannerAfter(40,20),"6156687");
 assert.equal(feedBannerAfter(10,5),null);
});
test("allowlisted spots only, isolated origin and sidebar unchanged",()=>{
 assert.equal(ONCLICKA_PUBLISHER_ID,"475661");
 assert.equal(SIDEBAR_SPOT,"6156644");
 for(const spot of ONCLICKA_FEED_SPOTS){
  const url=new URL(externalBannerUrl(spot));
  assert.equal(url.origin,AD_FRAME_ORIGIN);
  assert.equal(url.pathname,"/300x250-"+spot+".html");
 }
});
