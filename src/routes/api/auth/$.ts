import { createFileRoute } from "@tanstack/react-router";

async function handle(request: Request): Promise<Response> {
  const { handleAuthProxyRequest } = await import("@neondatabase/auth/server");
  const baseUrl = process.env["NEON_AUTH_BASE_URL"];
  const cookieSecret = process.env["NEON_AUTH_COOKIE_SECRET"];
  if (!baseUrl || !cookieSecret || cookieSecret.length < 32) {
    // Never expose internal env values to the browser.
    return Response.json({ error: "Authentication is not configured" }, { status: 503 });
  }
  const pathname = new URL(request.url).pathname;
  if (!pathname.startsWith("/api/auth/")) {
    return new Response("Not Found", { status: 404 });
  }
  const path = pathname.slice("/api/auth/".length);
  // Prevent a provider-only deletion from orphaning the separate social database and uploaded files.
  if(path==="delete-user"||path==="delete-user/callback")return Response.json({error:"Use Account deletion in profile settings."},{status:409});
  const response=await handleAuthProxyRequest({
    request,
    path,
    baseUrl,
    cookieSecret,
    sameSite: "lax",
  });
  // Authentication responses, including session listing, must never be cached by proxies.
  const headers=new Headers(response.headers);
  headers.set("Cache-Control","private, no-store");
  return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
}

export const Route = createFileRoute("/api/auth/$")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: ({ request }) => handle(request),
      POST: ({ request }) => handle(request),
      PUT: ({ request }) => handle(request),
      PATCH: ({ request }) => handle(request),
      DELETE: ({ request }) => handle(request),
    },
  },
});
