import {test} from "node:test";
import assert from "node:assert/strict";
import {isOnClickABannerSize,renderOnClickABanner,bannerFrameHeaders} from "../src/lib/onclicka-banner-document";
test("provider script is parser-inserted before the banner and before DOMContentLoaded",()=>{
 for(const [size,id] of [["300x100","6156466"],["300x250","6156465"]] as const){
  const html=renderOnClickABanner(size);
  assert.ok(html.includes('defer src="https://js.onclckmn.com/static/onclicka.js" data-admpid="475305"'));
  assert.ok(html.includes('data-banner-id="'+id+'"'));
  assert.ok(html.indexOf('id="onclicka-loader"')<html.indexOf('data-banner-id='));
  assert.equal((html.match(/static\/onclicka\.js/g)||[]).length,1);
  assert.ok(!html.includes('document.write'));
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
