import {ONCLICKA_FEED_SPOTS,type FeedBannerSpot} from "./onclicka-banner-document";
/** Count rendered posts, not pages. Rotate through all five spots, then restart. */
export function feedBannerAfter(postNumber:number,interval=10):FeedBannerSpot|null {
 if(!Number.isSafeInteger(postNumber)||postNumber<1||!Number.isSafeInteger(interval)||interval<10||postNumber%interval!==0)return null;
 return ONCLICKA_FEED_SPOTS[(postNumber/interval-1)%ONCLICKA_FEED_SPOTS.length]??null;
}
