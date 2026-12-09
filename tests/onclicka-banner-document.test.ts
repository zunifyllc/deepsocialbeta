import {test} from "node:test";
import assert from "node:assert/strict";
import {runInNewContext} from "node:vm";
import {isOnClickABannerSize,renderOnClickABanner,bannerFrameHeaders,ONCLICKA_PUBLISHER_ID} from "../src/lib/onclicka-banner-document";

test("new publisher and both spot IDs are rendered using the documented React banner loader",()=>{
 assert.equal(ONCLICKA_PUBLISHER_ID,"475661");
 for(const [size,id] of [["300x100","6156645"],["300x250","6156644"]] as const){
  const html=renderOnClickABanner(size);
  assert.ok(html.includes('async src="https://js.onclckmn.com/banner/oncbanner.m.js" data-onclicka-banner="475661"'));
  assert.ok(html.includes('data-banner-id="'+id+'"'));
  assert.ok(!/475305|6156465|6156466/.test(html));
  assert.equal((html.match(/banner\/oncbanner\.m\.js/g)||[]).length,1);
 }
});

test("wait for DOM and provider readiness, then request the correct spot once",()=>{
 for(const providerFirst of [true,false]){
  const html=renderOnClickABanner("300x250");
  const script=html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
  assert.ok(script);
  const handlers=new Map<string,Array<(e?:unknown)=>void>>();
  const calls:number[]=[];
  const document={
   readyState:"loading",
   documentElement:{dataset:{}},
   querySelector:()=>({}),
   addEventListener:(event:string,fn:(e?:unknown)=>void)=>handlers.set(event,[...(handlers.get(event)??[]),fn]),
  };
  const window={onclickaMini:{isInit:false,goId:(id:number)=>calls.push(id)}};
  const emit=(event:string)=>handlers.get(event)?.forEach(fn=>fn());
  runInNewContext(script,{window,document});
  if(providerFirst){window.onclickaMini.isInit=true;emit("onclickaMini");assert.equal(calls.length,0);emit("DOMContentLoaded");}
  else{emit("DOMContentLoaded");assert.equal(calls.length,0);window.onclickaMini.isInit=true;emit("onclickaMini");}
  emit("onclickaMini");
  assert.deepEqual(calls,[6156644]);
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
