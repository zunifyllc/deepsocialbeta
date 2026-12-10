import { useEffect, useRef, useState } from "react";
import { usePlatformSettings } from "@/hooks/use-platform-settings";
import { feedBannerAfter } from "@/lib/feed-ad-plan";
import { SITE_URL } from "@/lib/site";
import { useAdConsent } from "@/lib/ad-consent";
import {
  ONCLICKA_LOADER_URL,
  ONCLICKA_PUBLISHER_ID,
  SIDEBAR_SPOT,
  type FeedBannerSpot,
} from "@/lib/onclicka-banner-document";

const LOADER_SCRIPT_ID = "onclicka-admanager-loader";

function useProduction() {
  const [live, setLive] = useState(false);
  useEffect(() => {
    setLive(window.location.origin === SITE_URL);
  }, []);
  return live;
}

function ensureOnClickALoader(forceReload = false) {
  const existing = document.getElementById(LOADER_SCRIPT_ID);
  if (existing && !forceReload) return;
  if (existing) existing.remove();

  const script = document.createElement("script");
  script.id = LOADER_SCRIPT_ID;
  script.async = true;
  script.src = ONCLICKA_LOADER_URL;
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

function hasBannerContent(node: HTMLElement): boolean {
  return Boolean(
    node.querySelector("iframe,img,video,canvas,object,embed,a") ||
      (node.textContent && node.textContent.trim().length > 0),
  );
}

function OnClickABannerSlot({ spot }: { spot: FeedBannerSpot }) {
  const slotRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = slotRef.current;
    if (!node) return;

    const markIfFilled = () => {
      if (hasBannerContent(node)) {
        node.dataset["bannerStatus"] = "content-present";
        return true;
      }
      return false;
    };

    const observer = new MutationObserver(() => {
      markIfFilled();
    });
    observer.observe(node, { childList: true, subtree: true, characterData: true });

    const alreadyLoaded =
      document.documentElement.dataset["onclickaLoaderStatus"] === "loaded";
    ensureOnClickALoader(false);

    let rescanTimer: number | undefined;
    if (alreadyLoaded) {
      rescanTimer = window.setTimeout(() => {
        if (!markIfFilled()) {
          ensureOnClickALoader(true);
        }
      }, 1200);
    }

    const fallbackTimer = window.setTimeout(() => {
      if (!markIfFilled()) {
        node.dataset["bannerStatus"] = "no-content";
      }
    }, 15000);

    return () => {
      observer.disconnect();
      if (rescanTimer !== undefined) window.clearTimeout(rescanTimer);
      window.clearTimeout(fallbackTimer);
    };
  }, [spot]);

  return (
    <div
      ref={slotRef}
      data-banner-id={spot}
      className="relative flex min-h-[250px] w-[300px] max-w-full items-center justify-center overflow-hidden"
      style={{ width: 300, minHeight: 250 }}
    />
  );
}

function FeedBanner({ spot, position }: { spot: FeedBannerSpot; position: number }) {
  const ref = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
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
      { rootMargin: "400px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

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
