import { createFileRoute } from "@tanstack/react-router";

async function handle(request: Request): Promise<Response> {
  const { parseUploadThingToken } = await import("@/lib/storage-resource.server");
  const token = process.env["UPLOADTHING_TOKEN"];
  if (!parseUploadThingToken(token)) {
    // A missing/legacy token must not mislead operators with a healthy GET
    // file route list and a mysterious 500 only on real upload requests.
    return Response.json(
      { error: "Media uploads are not configured. Configure the UploadThing V7 token on this deployment." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const [{ createRouteHandler }, { uploadRouter }] = await Promise.all([
    import("uploadthing/server"),
    import("@/lib/uploadthing.server"),
  ]);
  const handler = createRouteHandler({ router: uploadRouter });
  return handler(request);
}

export const Route = createFileRoute("/api/uploadthing")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: ({ request }) => handle(request),
      POST: ({ request }) => handle(request),
    },
  },
});
