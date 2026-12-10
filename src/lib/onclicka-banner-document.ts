/** Same-origin OnClickA banner configuration for DeepSocial. */
export const ONCLICKA_FEED_SPOTS = ["6156644", "6156687", "6156688", "6156692", "6156693"] as const;
export type FeedBannerSpot = typeof ONCLICKA_FEED_SPOTS[number];
export const ONCLICKA_PUBLISHER_ID = "475661";
export const ONCLICKA_LOADER_URL = "https://js.wpadmngr.com/static/adManager.js";
export const AD_FRAME_ORIGIN = "https://deepsocial-adframes.vercel.app";
export const SIDEBAR_SPOT = ONCLICKA_FEED_SPOTS[0];
export function externalBannerUrl(spot: FeedBannerSpot): string {
  if (!ONCLICKA_FEED_SPOTS.includes(spot)) throw new Error("Invalid banner spot");
  return new URL("/300x250-" + spot + ".html", AD_FRAME_ORIGIN).href;
}
