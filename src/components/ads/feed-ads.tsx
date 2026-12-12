import { useEffect, useRef, useState } from "react";
import { usePlatformSettings } from "@/hooks/use-platform-settings";
import { feedBannerAfter } from "@/lib/feed-ad-plan";
import { SITE_URL } from "@/lib/site";
import { useAdConsent } from "@/lib/ad-consent";
import {
  ONCLICKA_FEED_SPOTS,
  ONCLICKA_LOADER_URL,
  ONCLICKA_PUBLISHER_ID,
  SIDEBAR_SPOT,
  type FeedBannerSpot,
} from "@/lib/onclicka-banner-document";

const LOADER_SCRIPT_ID = "onclicka-admanager-loader";
let pendingRescanTimer: number | undefined;
let lastLoaderInjectAt = 0;

function isProductionOrigin(): boolean {
  if (typeof window === "undefined") return false;
  return window.location.origin === SITE_URL;
}

function useProduction() {
  const [live, setLive] = useState(false);
  useEffect(() => {
    setLive(isProductionOrigin());
  }, []);
  return live;
}

function injectOnClickALoader(forceReload = false) {
  if (typeof document === "undefined") return;
  const now = Date.now();
  const existing = document.getElementById(LOADER_SCRIPT_ID);
  if (existing && !forceReload) return;
  // Coalesce rapid reload requests across multiple mounted slots
  if (forceReload && now - lastLoaderInjectAt < 900) return;
  if (existing) existing.remove();

  lastLoaderInjectAt = now;
  const script = document.createElement("script");
  script.id = LOADER_SCRIPT_ID;
  script.async = true;
  script.src = forceReload ? `${ONCLICKA_LOADER_URL}?r=${now}` : ONCLICKA_LOADER_URL;
  script.setAttribute("data-admpid", ONCLICKA_PUBLISHER_ID);
  document.documentElement.dataset["onclickaLoaderStatus"] = "loading";
  script.addEventListener("load", () => {
    document.documentElement.dataset["onclickaLoaderStatus"] = "loaded";
  });
  script.addEventListener("error", () => {
    document.documentElement.dataset["onclickaLoaderStatus"] = "error";
  });
  document.head.appendChild(script);
}

function scheduleCoalescedRescan(delayMs = 250) {
  if (typeof window === "undefined") return;
  if (pendingRescanTimer !== undefined) return;
  pendingRescanTimer = window.setTimeout(() => {
    pendingRescanTimer = undefined;
    injectOnClickALoader(true);
  }, delayMs);
}

function hasBannerContent(node: HTMLElement): boolean {
  const media = node.querySelector("iframe,img,video,canvas,object,embed,a");
  if (media) return true;
  return Boolean(node.textContent && node.textContent.trim().length > 0);
}

function nextBackupSpot(current: FeedBannerSpot): FeedBannerSpot {
  const idx = ONCLICKA_FEED_SPOTS.indexOf(current);
  return ONCLICKA_FEED_SPOTS[(idx + 1) % ONCLICKA_FEED_SPOTS.length] ?? current;
}

function OnClickABannerSlot({ spot }: { spot: FeedBannerSpot }) {
  const slotRef = useRef<HTMLDivElement>(null);
  const [activeSpot, setActiveSpot] = useState<FeedBannerSpot>(spot);
  const [filled, setFilled] = useState(false);

  useEffect(() => {
    setActiveSpot(spot);
    setFilled(false);
  }, [spot]);

  useEffect(() => {
    const node = slotRef.current;
    if (!node) return;
    let cancelled = false;
    let rotated = false;

    const markIfFilled = () => {
      if (cancelled) return false;
      if (hasBannerContent(node)) {
        node.dataset["bannerStatus"] = "content-present";
        setFilled(true);
        return true;
      }
      return false;
    };

    const observer = new MutationObserver(() => {
      // Prevent duplicate iframes when a later slot triggers an adManager rescan
      const iframes = node.querySelectorAll("iframe");
      for (let i = 1; i < iframes.length; i += 1) {
        iframes[i]?.remove();
      }
      markIfFilled();
    });
    observer.observe(node, { childList: true, subtree: true, characterData: true });

    // Ensure loader is injected immediately on mount
    const status = document.documentElement.dataset["onclickaLoaderStatus"];
    if (!status || status === "error") {
      injectOnClickALoader(status === "error");
    } else if (status === "loaded") {
      scheduleCoalescedRescan(150);
    }

    // Retry 1: if still empty shortly after mount (covers slots mounted while loader was still loading)
    const retry1 = window.setTimeout(() => {
      if (!markIfFilled()) {
        scheduleCoalescedRescan(100);
      }
    }, 900);

    // Retry 2: if still empty after 3s, rotate to a backup OnClickA spot ID and rescan
    const retry2 = window.setTimeout(() => {
      if (!markIfFilled() && !rotated) {
        rotated = true;
        const backup = nextBackupSpot(activeSpot);
        if (backup !== activeSpot) {
          setActiveSpot(backup);
        } else {
          scheduleCoalescedRescan(100);
        }
      }
    }, 3200);

    // Final retry after 6.5s
    const retry3 = window.setTimeout(() => {
      if (!markIfFilled()) {
        scheduleCoalescedRescan(100);
      }
    }, 6500);

    const fallbackTimer = window.setTimeout(() => {
      if (!markIfFilled()) {
        node.dataset["bannerStatus"] = "no-content";
      }
    }, 15000);

    return () => {
      cancelled = true;
      observer.disconnect();
      window.clearTimeout(retry1);
      window.clearTimeout(retry2);
      window.clearTimeout(retry3);
      window.clearTimeout(fallbackTimer);
    };
  }, [activeSpot]);

  return (
    <div className="relative flex min-h-[250px] w-[300px] max-w-full items-center justify-center overflow-hidden rounded-lg">
      {!filled && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 animate-pulse rounded-lg bg-muted/40"
        />
      )}
      <div
        key={activeSpot}
        ref={slotRef}
        data-clickadilla-banner={activeSpot}
        data-banner-id={activeSpot}
        className="relative z-10 flex min-h-[250px] w-[300px] max-w-full items-center justify-center overflow-hidden"
        style={{ width: 300, minHeight: 250 }}
      />
    </div>
  );
}

function FeedBanner({ spot, position }: { spot: FeedBannerSpot; position: number }) {
  const ref = useRef<HTMLElement>(null);
  // Pre-mount the first feed banner immediately so it is ready without scroll delay
  const [near, setNear] = useState(position <= 5);

  useEffect(() => {
    if (near) return;
    const node = ref.current;
    if (!node) return;
    if (!("IntersectionObserver" in window)) {
      setNear(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: "1200px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [near]);

  return (
    <aside
      ref={ref}
      aria-label="Advertisement"
      data-testid={`feed-ad-rectangle-${position}`}
      data-banner-spot={spot}
      className="flex min-h-[280px] flex-col items-center border-b border-border py-3"
    >
      <span className="mb-1 text-[10px] uppercase tracking-wide text-muted-foreground">
        Advertisement
      </span>
      {near && <OnClickABannerSlot spot={spot} />}
    </aside>
  );
}

export function FeedAdsAfter({ position }: { position: number }) {
  const settings = usePlatformSettings();
  const live = useProduction();
  const consent = useAdConsent();
  const spot = feedBannerAfter(position, settings.rectangle_interval);
  const eligible =
    live &&
    consent !== "declined" &&
    settings.ads_enabled &&
    settings.rectangle_enabled &&
    spot !== null;
  if (!eligible || !spot) return null;
  return <FeedBanner key={`${spot}-${position}`} spot={spot} position={position} />;
}

export function SidebarOnClickAAd() {
  const settings = usePlatformSettings();
  const consent = useAdConsent();
  const live = useProduction();
  const [desktop, setDesktop] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const update = () => setDesktop(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const eligible =
    live &&
    desktop &&
    consent !== "declined" &&
    settings.ads_enabled &&
    settings.rectangle_enabled;
  if (!eligible) return null;

  return (
    <aside
      aria-label="Advertisement"
      data-testid="sidebar-onclicka-ad"
      className="flex w-full flex-col items-center overflow-hidden rounded-2xl border border-border bg-background py-2"
    >
      <span className="mb-1 text-[10px] uppercase tracking-wide text-muted-foreground">
        Advertisement
      </span>
      <OnClickABannerSlot spot={SIDEBAR_SPOT} />
    </aside>
  );
}

export function InlineOnClickAAd({
  slotIndex = 0,
  testId = "inline-onclicka-ad",
}: {
  slotIndex?: number;
  testId?: string;
}) {
  const settings = usePlatformSettings();
  const consent = useAdConsent();
  const live = useProduction();
  const spot = ONCLICKA_FEED_SPOTS[Math.abs(slotIndex) % ONCLICKA_FEED_SPOTS.length]!;
  const eligible =
    live &&
    consent !== "declined" &&
    settings.ads_enabled &&
    settings.rectangle_enabled;
  if (!eligible) return null;

  return (
    <aside
      aria-label="Advertisement"
      data-testid={testId}
      data-banner-spot={spot}
      className="flex min-h-[280px] flex-col items-center border-b border-border py-3"
    >
      <span className="mb-1 text-[10px] uppercase tracking-wide text-muted-foreground">
        Advertisement
      </span>
      <OnClickABannerSlot spot={spot} />
    </aside>
  );
}
