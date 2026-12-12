import { createStart, createCsrfMiddleware, createMiddleware } from "@tanstack/react-start";

import { renderErrorPage } from "./lib/error-page";

const PRIVATE_CACHE_PREFIXES = [
  "/home",
  "/auth",
  "/admin",
  "/settings",
  "/notifications",
  "/messages",
  "/bookmarks",
  "/lists",
  "/analytics",
  "/compose",
  "/api",
  "/_server",
];

// Cache cookie-less public GET pages at the Vercel Edge for Googlebot & guests;
// keep authenticated requests, server functions, and private routes strictly no-store.
const privacyCacheMiddleware = createMiddleware().server(async ({ request, next, handlerType }) => {
  const { setResponseHeader } = await import("@tanstack/react-start/server");
  const path = new URL(request.url).pathname;
  const hasAuthHeader =
    Boolean(request.headers.get("cookie")) || Boolean(request.headers.get("authorization"));
  const isPrivatePath =
    path === "/" ||
    PRIVATE_CACHE_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));

  if (handlerType !== "serverFn" && request.method === "GET" && !hasAuthHeader && !isPrivatePath) {
    setResponseHeader("Cache-Control", "public, max-age=0, must-revalidate");
    setResponseHeader("CDN-Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
    setResponseHeader("Vercel-CDN-Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
    setResponseHeader("Vary", "Cookie, Authorization");
  } else {
    setResponseHeader("Cache-Control", "private, no-store, max-age=0");
    setResponseHeader("CDN-Cache-Control", "no-store");
    setResponseHeader("Vercel-CDN-Cache-Control", "no-store");
  }
  return next();
});

const errorMiddleware = createMiddleware().server(async ({ next }) => {
  try {
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    console.error(error);
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
});

// Do not enable maintenance by migration. It is an explicit, expiring admin action.
// Auth and legal routes are exempt; admin sessions can always enter the dashboard.
const maintenanceMiddleware=createMiddleware().server(async({request,next,handlerType})=>{
 const url=new URL(request.url),path=url.pathname;
 if(handlerType!=="serverFn"&&(path==="/auth"||path.startsWith("/api/")||["/privacy","/terms","/cookies","/community-guidelines","/help","/contact","/robots.txt","/sitemap.xml","/favicon.svg","/manifest.webmanifest","/sw.js"].includes(path)||path.startsWith("/assets/")||path.startsWith("/icons/")))return next();
 let state:Awaited<ReturnType<typeof import("./lib/platform-settings.server").readMaintenance>>=null;
 try{state=await (await import("./lib/platform-settings.server")).readMaintenance();}catch{return next();}
 if(!state)return next();
 try{const user=await (await import("./lib/auth.server")).getSessionUserId(request.headers);if(user&&await (await import("./lib/neon/features.server")).hasAdminRole(user))return next();}catch{}
 const headers={"Cache-Control":"private, no-store","Retry-After":"300","X-Robots-Tag":"noindex"};
 if(handlerType==="serverFn"||request.method!=="GET")return Response.json({error:"Maintenance in progress"},{status:503,headers});
 const message=state.maintenance_message.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
 return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DeepSocial maintenance</title><body style="font:16px system-ui;max-width:36rem;margin:4rem auto;padding:1rem"><h1>Scheduled maintenance</h1><p>${message}</p><p><a href="/auth">Sign in</a> · <a href="/contact">Contact support</a></p></body></html>`,{status:503,headers:{...headers,"Content-Type":"text/html; charset=utf-8"}});
});

// Start installs this automatically when src/start.ts is absent; defining the
// file opts out, so re-add it explicitly to keep server functions protected
// from cross-site requests.
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
});

export const startInstance = createStart(() => ({
  requestMiddleware: [privacyCacheMiddleware, errorMiddleware, csrfMiddleware, maintenanceMiddleware],
}));
