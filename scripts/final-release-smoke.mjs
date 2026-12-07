import assert from "node:assert/strict";
import {chromium} from "playwright";
const origin="https://deepsocial.zunify.site";
const browser=await chromium.launch({headless:true});
const results=[];
async function step(name,fn){try{await fn();results.push({name,passed:true});console.log("PASS "+name);}catch(e){results.push({name,passed:false});console.log("FAIL "+name+" "+String(e.message).slice(0,400));}}
try{
 const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:"block"});
 let mocks=0;
 await context.route("**/*",async route=>{
  const u=new URL(route.request().url());
  if(u.hostname==="js.onclckmn.com"){mocks++;return route.fulfill({status:200,contentType:"application/javascript",body:"setTimeout(()=>{const s=document.querySelector('[data-banner-id]');if(s)s.textContent='Mock ad';},50);"});}
  if(u.origin!==origin)return route.abort();
  return route.continue();
 });
 const page=await context.newPage();page.setDefaultTimeout(15000);
 let exceptions=0;page.on("pageerror",()=>exceptions++);
 const clickChoice=async choice=>{
   const dialog=page.getByRole("dialog",{name:"Advertising preferences"});
   for(let i=0;i<3&&!await dialog.isVisible();i++){
     await page.getByRole("button",{name:"Advertising preferences",exact:true}).click();
     await dialog.waitFor({state:"visible",timeout:3000}).catch(()=>{});
   }
   await dialog.getByRole("button",{name:choice+" advertising",exact:true}).click();
   await dialog.waitFor({state:"hidden"});
 };
 const openExplore=async()=>{await page.goto(origin+"/explore",{waitUntil:"networkidle"});await page.getByRole("heading",{name:"Explore",exact:true}).waitFor();};
 await step("Mobile Explore loads and has no initial ad frames",async()=>{await openExplore();assert.equal(await page.locator('iframe[title^="OnClickA"]').count(),0);assert.equal(mocks,0);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));});
 await step("Advertising decline and withdrawal",async()=>{
   await clickChoice("Decline");assert.equal(await page.evaluate(()=>localStorage.getItem("deepsocial-ad-consent-v1")),"declined");assert.equal(await page.locator('iframe[title^="OnClickA"]').count(),0);
   await clickChoice("Accept");assert.equal(await page.evaluate(()=>localStorage.getItem("deepsocial-ad-consent-v1")),"accepted");
   const slot=page.getByTestId("feed-ad-small-5");
   await slot.waitFor();await slot.scrollIntoViewIfNeeded();const frame=slot.locator("iframe");
   assert.equal(await frame.getAttribute("width"),"300");assert.equal(await frame.getAttribute("height"),"100");assert.match(await frame.getAttribute("srcdoc"),/data-banner-id="6156466"/);assert.match(await frame.getAttribute("srcdoc"),/data-admpid="475305"/);assert.ok(!(await frame.getAttribute("sandbox")).includes("allow-same-origin"));
   await slot.frameLocator("iframe").getByText("Mock ad",{exact:true}).waitFor();assert.ok(mocks>0);
   await clickChoice("Decline");await slot.waitFor({state:"detached"});
 });
 await step("People navigation",async()=>{await page.getByRole("link",{name:"Find people",exact:true}).click();await page.getByRole("heading",{name:"Discover people"}).waitFor();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));});
 await step("Anonymous admin redirects to sign-in",async()=>{await page.goto(origin+"/admin",{waitUntil:"networkidle"});await page.waitForURL("**/auth");await page.getByRole("heading",{name:"Welcome to DeepSocial"}).waitFor();assert.equal(await page.getByRole("heading",{name:"Admin dashboard"}).count(),0);});
 await step("Sign-in, signup and reset forms",async()=>{await page.goto(origin+"/auth",{waitUntil:"networkidle"});await page.getByRole("button",{name:"Sign up",exact:true}).click();await page.getByLabel("Username",{exact:true}).waitFor();await page.getByRole("button",{name:"Create account",exact:true}).waitFor();await page.getByRole("button",{name:"Sign in",exact:true}).click();await page.getByRole("button",{name:"Forgot password?",exact:true}).click();await page.getByRole("button",{name:"Send reset link",exact:true}).waitFor();});
 await step("Anonymous messages redirects",async()=>{await page.goto(origin+"/messages",{waitUntil:"networkidle"});await page.waitForURL("**/auth");await page.getByRole("heading",{name:"Welcome to DeepSocial"}).waitFor();});
 await step("Contact and support sign-in guard",async()=>{await page.goto(origin+"/contact",{waitUntil:"networkidle"});await page.getByRole("heading",{name:"Contact",exact:true}).waitFor();await page.getByRole("link",{name:"Sign in to submit a private support ticket."}).waitFor();});
 await step("Desktop Explore layout",async()=>{await page.setViewportSize({width:1440,height:900});await openExplore();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));assert.equal(await page.locator('iframe[title^="OnClickA"]').count(),0);});
 await step("PWA manifest and service worker endpoints",async()=>{const m=await context.request.get(origin+"/manifest.webmanifest");assert.equal(m.status(),200);const manifest=await m.json();assert.equal(manifest.display,"standalone");assert.ok(manifest.icons.length>=2);const sw=await context.request.get(origin+"/sw.js");assert.equal(sw.status(),200);assert.match(await sw.text(),/You are offline/);});
 await step("Uncaught browser exceptions",async()=>{assert.equal(exceptions,0);});
 console.log(JSON.stringify({results,providerRequestsMocked:mocks,livePublisherRequests:0}));
 if(results.some(r=>!r.passed))process.exitCode=1;
 await context.close();
}finally{await browser.close();}
