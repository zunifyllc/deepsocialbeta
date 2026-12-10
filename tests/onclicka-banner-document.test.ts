import {test} from "node:test";
import assert from "node:assert/strict";
import {ONCLICKA_BANNERS,ONCLICKA_PUBLISHER_ID,AD_FRAME_ORIGIN,externalBannerUrl} from "../src/lib/onclicka-banner-document";
test("both ad frames resolve to the separate fixed HTTPS origin, not the app",()=>{
 assert.equal(ONCLICKA_PUBLISHER_ID,"475661");
 assert.equal(ONCLICKA_BANNERS["300x100"].spot,"6156645");
 assert.equal(ONCLICKA_BANNERS["300x250"].spot,"6156644");
 for(const size of ["300x100","300x250"] as const){
  const url=new URL(externalBannerUrl(size));
  assert.equal(url.origin,AD_FRAME_ORIGIN);
  assert.notEqual(url.origin,"https://deepsocial.zunify.site");
  assert.equal(url.pathname,"/"+size+".html");
 }
});
