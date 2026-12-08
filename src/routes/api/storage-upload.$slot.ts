import { createFileRoute } from "@tanstack/react-router";
async function handle(request:Request, rawSlot:string):Promise<Response> {
  if (!/^(?:[2-9]|1[0-9]|2[01])$/.test(rawSlot)) return new Response("Not found",{status:404});
  const slot=Number(rawSlot);
  try {
    const [{createRouteHandler},{makeUploadRouter},{boundStorageCredential,callbackOrigin}]=await Promise.all([
      import("uploadthing/server"),import("@/lib/uploadthing.server"),import("@/lib/storage-routing.server"),
    ]);
    const credential=await boundStorageCredential(slot);
    const handler=createRouteHandler({router:makeUploadRouter(slot),config:{token:credential.token,callbackUrl:callbackOrigin()+"/api/storage-upload/"+slot}});
    return handler(request);
  } catch {
    return Response.json({error:"Storage unavailable"},{status:503,headers:{"Cache-Control":"no-store"}});
  }
}
export const Route=createFileRoute("/api/storage-upload/$slot")({
  staticData:{sitemap:false},
  server:{handlers:{GET:({request,params})=>handle(request,params.slot),POST:({request,params})=>handle(request,params.slot)}},
});
