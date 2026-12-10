/** Publisher-supplied banner sizes and IDs. No user data enters this document. */
export const ONCLICKA_BANNERS = {
  "300x100": { width:300, height:100, spot:"6156645" },
  "300x250": { width:300, height:250, spot:"6156644" },
} as const;
export const ONCLICKA_PUBLISHER_ID = "475661";
export type OnClickABannerSize=keyof typeof ONCLICKA_BANNERS;
export function isOnClickABannerSize(value:string):value is OnClickABannerSize {
  return Object.hasOwn(ONCLICKA_BANNERS,value);
}
export function bannerFrameHeaders():HeadersInit {
 return {
  "Content-Type":"text/html; charset=utf-8",
  "Cache-Control":"no-store",
  "Content-Security-Policy":"frame-ancestors https://deepsocial.zunify.site; sandbox allow-scripts allow-forms allow-popups",
  "Referrer-Policy":"origin",
  "X-Content-Type-Options":"nosniff",
 };
}
export function renderOnClickABanner(size:OnClickABannerSize):string {
 const {width,height,spot}=ONCLICKA_BANNERS[size];
 return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Advertisement</title>
<style>html,body{margin:0;padding:0;overflow:hidden;background:transparent}body{display:flex;justify-content:center;align-items:flex-start}#ad-status{position:absolute;inset:0;display:grid;place-items:center;color:#64748b;font:12px system-ui;pointer-events:none}#ad-status[hidden]{display:none}</style>
<script>
(function(){
  function status(message){
    var el=document.getElementById("ad-status");
    if(el){el.hidden=false;el.textContent=message;}
  }
  document.addEventListener("load",function(e){
    if(e.target&&e.target.id==="onclicka-loader")document.documentElement.dataset.loaderStatus="loaded";
  },true);
  document.addEventListener("error",function(e){
    if(e.target&&e.target.id==="onclicka-loader"){
      document.documentElement.dataset.loaderStatus="error";
      status("Advertisement unavailable");
    }
  },true);
  document.addEventListener("DOMContentLoaded",function(){
    var slot=document.querySelector("[data-nat]");
    var label=document.getElementById("ad-status");
    if(!slot||!label)return;
    function update(){
      if(slot.querySelector("iframe,img,video,canvas,object,embed")||slot.textContent.trim()){
        label.hidden=true;
        document.documentElement.dataset.bannerStatus="content-present";
        return true;
      }
      return false;
    }
    var observer=new MutationObserver(update);
    observer.observe(slot,{childList:true,subtree:true,characterData:true});
    setTimeout(function(){
      if(!update()){
        document.documentElement.dataset.bannerStatus="no-content";
        status("Advertisement unavailable");
      }
    },15000);
  },{once:true});
})();
</script>
<script id="onclicka-loader" async src="https://js.onclckmn.com/static/onclicka.js" data-admpid="${ONCLICKA_PUBLISHER_ID}"></script>
</head><body><div data-nat="${spot}" style="width:${width}px;height:${height}px"></div><div id="ad-status" hidden></div></body></html>`;
}
