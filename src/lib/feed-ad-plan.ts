import {ONCLICKA_FEED_SPOTS,SIDEBAR_SPOT,type FeedBannerSpot} from "./onclicka-banner-document";

const FEED_ONLY_SPOTS = ONCLICKA_FEED_SPOTS.filter((s) => s !== SIDEBAR_SPOT);

/** Count rendered posts, not pages. Rotate through dedicated feed spots without colliding with the sidebar spot. */
export function feedBannerAfter(postNumber:number,interval=5):FeedBannerSpot|null {
  const safeInterval = Number.isSafeInteger(interval) && interval >= 3 ? interval : 5;
  if (!Number.isSafeInteger(postNumber) || postNumber < 1 || postNumber % safeInterval !== 0) return null;
  const pool = FEED_ONLY_SPOTS.length > 0 ? FEED_ONLY_SPOTS : ONCLICKA_FEED_SPOTS;
  return pool[(postNumber / safeInterval - 1) % pool.length] ?? null;
}
