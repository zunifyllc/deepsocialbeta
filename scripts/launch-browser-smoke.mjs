import assert from "node:assert/strict";
import {chromium} from "playwright";
const browser=await chromium.launch({headless:true});
try{
 const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:"block"});
 let mocked=0;
 await context.route("**/*",async route=>{
   const u=new URL(route.request().url());
   if(u.hostname==="js.onclckmn.com"){
     mocked++;
     return route.fulfill({status:200,contentType:"application/javascript",body:"document.addEventListener('DOMContentLoaded',()=>{});setTimeout(()=>{const slot=document.querySelector('[data-banner-id]');if(slot){slot.textContent='QA mock banner';slot.style.height='100px';}},0);"});
   }
   if(u.hostname!=="deepsocial.zunify.site")return route.abort();
   return route.continue();
 });
 const page=await context.newPage();
 await page.goto("https://deepsocial.zunify.site/explore",{waitUntil:"domcontentloaded"});
 await page.getByRole("heading",{name:"Explore",exact:true}).waitFor();
 await page.getByRole("link",{name:"Find people",exact:true}).waitFor();
 assert.equal(mocked,0,"ad requests before consent");
 assert.equal(await page.locator('iframe[title^="OnClickA"]').count(),0,"no ad frames before consent");
 const choose=page.getByRole("button",{name:"Decline advertising",exact:true});
 if(await choose.count())await choose.click();
 else {await page.getByRole("button",{name:"Advertising preferences",exact:true}).click();await page.getByRole("button",{name:"Decline advertising",exact:true}).click();}
 assert.equal(await page.locator('iframe[title^="OnClickA"]').count(),0,"decline leaves no ads");
 await page.getByRole("button",{name:"Advertising preferences",exact:true}).click();
 await page.getByRole("button",{name:"Accept advertising",exact:true}).click();
 const small=page.getByTestId("feed-ad-small-5");
 await small.scrollIntoViewIfNeeded();await small.waitFor();
 const frame=small.locator("iframe");
 assert.equal(await frame.getAttribute("width"),"300");
 assert.equal(await frame.getAttribute("height"),"100");
 assert.match(await frame.getAttribute("srcdoc"),/data-banner-id="6156466"/);
 assert.match(await frame.getAttribute("srcdoc"),/data-admpid="475305"/);
 await small.frameLocator("iframe").getByText("QA mock banner",{exact:true}).waitFor({timeout:15000});
 assert.ok(mocked>0,"intercepted provider script ran in the isolated frame");
 await page.getByRole("button",{name:"Advertising preferences",exact:true}).click();
 await page.getByRole("button",{name:"Decline advertising",exact:true}).click();
 await small.waitFor({state:"detached"});
 console.log(JSON.stringify({test:"advertising consent and slot",passed:true,providerRequestsMocked:mocked,livePublisherRequests:0}));
 await page.getByRole("link",{name:"Find people",exact:true}).click();
 await page.getByRole("heading",{name:"Discover people"}).waitFor();
 console.log(JSON.stringify({test:"mobile people navigation",passed:true}));
 await context.close();
}finally{await browser.close();}
