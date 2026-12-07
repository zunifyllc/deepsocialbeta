import { createStart, createCsrfMiddleware, createMiddleware } from "@tanstack/react-start";

import { renderErrorPage } from "./lib/error-page";

// Dynamic SSR, server functions and API responses can depend on the signed-in viewer.
const privacyCacheMiddleware = createMiddleware().server(async ({ next }) => {
  const {setResponseHeader}=await import("@tanstack/react-start/server");
  setResponseHeader("Cache-Control","private, no-store, max-age=0");
  setResponseHeader("CDN-Cache-Control","no-store");
  setResponseHeader("Vercel-CDN-Cache-Control","no-store");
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

// Start installs this automatically when src/start.ts is absent; defining the
// file opts out, so re-add it explicitly to keep server functions protected
// from cross-site requests.
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
});

export const startInstance = createStart(() => ({
  requestMiddleware: [privacyCacheMiddleware,errorMiddleware,csrfMiddleware],
}));
