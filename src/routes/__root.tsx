import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { SITE_URL } from "@/lib/site";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { AuthProvider } from "@/hooks/use-auth";
import { ThemeProvider } from "@/hooks/use-theme";
import { Toaster } from "@/components/ui/sonner";
import { InstallApp } from "@/components/install-app";

const GLOBAL_JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: "DeepSocial",
      description: "DeepSocial — share posts, follow people and join the conversation.",
      potentialAction: {
        "@type": "SearchAction",
        target: `${SITE_URL}/search?q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "DeepSocial",
      url: SITE_URL,
      logo: `${SITE_URL}/icons/apple-touch-icon.png`,
    },
  ],
}).replace(/</g, "\\u003c");

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset?: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error as Error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset?.();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "google-site-verification", content: "ON4jdSpk1AU7Tazh9gKRena3THcr_jfrvK8JtHPB11g" },
      { title: "DeepSocial" },
      { name: "description", content: "DeepSocial — share posts, follow people and join the conversation." },
      { name: "keywords", content: "deepsocial, social media platform, microblogging community, share posts online, trending hashtags, public feed, social network, join conversations, follow creators, twitter alternative, threads alternative, real time social feed, creator network, online discussions, viral posts, tech community, digital creators, open social platform, post updates online, discover trending topics, social media app" },
      { name: "author", content: "DeepSocial" },
      { name: "robots", content: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" },
      { name: "theme-color", content: "#ffffff" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "DeepSocial" },
      { property: "og:site_name", content: "DeepSocial" },
      { property: "og:title", content: "DeepSocial" },
      { property: "og:description", content: "DeepSocial — share posts, follow people and join the conversation." },
      { property: "og:type", content: "website" },
      { property: "og:image", content: `${SITE_URL}/icons/apple-touch-icon.png` },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:site", content: "@DeepSocial" },
      { name: "twitter:image", content: `${SITE_URL}/icons/apple-touch-icon.png` },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml", sizes: "any" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/icons/apple-touch-icon.png", sizes: "180x180" },
      { rel: "alternate", type: "application/rss+xml", title: "DeepSocial RSS Feed", href: "/rss.xml" },
      { rel: "preconnect", href: "https://js.wpadmngr.com", crossOrigin: "anonymous" },
      { rel: "preconnect", href: "https://na.nawpush.com", crossOrigin: "anonymous" },
      { rel: "preconnect", href: "https://js.onclckbnr.com", crossOrigin: "anonymous" },
      { rel: "dns-prefetch", href: "https://js.wpadmngr.com" },
      { rel: "preload", as: "script", href: "https://js.wpadmngr.com/static/adManager.js" },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: GLOBAL_JSON_LD,
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ThemeProvider>
          {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
          <Outlet />
          <Toaster />
          <InstallApp />
        </ThemeProvider>
      </AuthProvider>

    </QueryClientProvider>
  );
}
