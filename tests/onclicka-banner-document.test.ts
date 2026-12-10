import {test} from "node:test";
import assert from "node:assert/strict";
import {isOnClickABannerSize,renderOnClickABanner,bannerFrameHeaders,ONCLICKA_PUBLISHER_ID} from "../src/lib/onclicka-banner-document";
test("website banner uses publisher head script and website-specific native spot markup",()=>{
 assert.equal(ONCLICKA_PUBLISHER_ID,"475661");
 for(const [size,id] of [["300x100","6156645"],["300x250","6156644"]] as const){
  const html=renderOnClickABanner(size);
  assert.ok(html.includes('async src="https://js.onclckmn.com/static/onclicka.js" data-admpid="475661"'));
  assert.ok(html.includes('data-nat="'+id+'"'));
  assert.ok(html.indexOf('id="onclicka-loader"')<html.indexOf('data-nat="'+id+'"'));
  assert.equal((html.match(/static\/onclicka\.js/g)||[]).length,1);
  assert.ok(!/onclickaMini|oncbanner\.m\.js|475305|6156465|6156466/.test(html));
  assert.ok(html.includes("Advertisement unavailable"));
  assert.ok(html.includes("MutationObserver"));
 }
});
test("banner document is isolated and sizes are allowlisted",()=>{
 assert.ok(!isOnClickABannerSize("__proto__"));
 assert.ok(!isOnClickABannerSize("728x90"));
 const headers=new Headers(bannerFrameHeaders());
 const csp=headers.get("Content-Security-Policy")||"";
 assert.ok(csp.includes("frame-ancestors https://deepsocial.zunify.site"));
 assert.ok(csp.includes("sandbox allow-scripts"));
 assert.ok(!csp.includes("allow-same-origin"));
 assert.equal(headers.get("Cache-Control"),"no-store");
});
