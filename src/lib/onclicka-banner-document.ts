/** External, isolated ad host. Never allow same-origin sandbox privileges on app-hosted advertising. */
export const ONCLICKA_BANNERS={
 "300x100":{width:300,height:100,spot:"6156645"},
 "300x250":{width:300,height:250,spot:"6156644"},
} as const;
export const ONCLICKA_PUBLISHER_ID="475661";
export const AD_FRAME_ORIGIN="https://deepsocial-adframes.vercel.app";
export type OnClickABannerSize=keyof typeof ONCLICKA_BANNERS;
export function externalBannerUrl(size:OnClickABannerSize):string {
 if(!Object.hasOwn(ONCLICKA_BANNERS,size))throw new Error("Invalid banner size");
 return new URL("/"+size+".html",AD_FRAME_ORIGIN).href;
}
