// No private content, API responses, session state or user media is cached.
self.addEventListener("install", (event) => { event.waitUntil(self.skipWaiting()); });
self.addEventListener("activate", (event) => { event.waitUntil(self.clients.claim()); });
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || request.mode !== "navigate" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  event.respondWith(fetch(request, {cache: "no-store"}).catch(() => new Response(
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>DeepSocial – Offline</title><body style="background:#ffffff;color:#1f2937;font:16px system-ui;padding:2rem"><h1>You are offline</h1><p>Reconnect to the internet and reopen DeepSocial. Your private content is not stored offline.</p><p><a href="/" style="color:#2563eb">Try again</a></p></body></html>',
    {status:200,headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}}
  )));
});
