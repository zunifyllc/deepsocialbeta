// UploadThing v7 file router. This module is server-only and never ships
// the UPLOADTHING_TOKEN to browsers.
import { createUploadthing, UploadThingError, UTApi } from "uploadthing/server";
import type { FileRouter } from "uploadthing/server";
import { validatePostVideo } from "./video-rules";

const f = createUploadthing();

type UploadPurpose = "media" | "avatars" | "banners";

function createImageUploader(purpose: UploadPurpose) {
  // Wait for the callback to register file ownership in Neon before resolving
  // the client upload. Otherwise an immediate delete can race media_assets.
  return f({
    image: { maxFileSize: "8MB", maxFileCount: 1 },
  }, { awaitServerData: true })
    .middleware(async ({ req, files }) => {
      // UploadThing accepts power-of-two size literals. Enforce our strict 5MB
      // product limit and MIME allow-list BEFORE requesting signed upload URLs.
      const maxBytes = 5 * 1024 * 1024;
      const allowed = ["image/png", "image/jpeg", "image/gif", "image/webp"];
      if (files.some((file) => file.size > maxBytes || !allowed.includes(file.type))) {
        throw new UploadThingError("Only PNG, JPEG, GIF or WebP images up to 5MB are allowed");
      }
      const { getSessionUserId } = await import("./auth.server");
      const userId = await getSessionUserId(req.headers);
      if (!userId) throw new UploadThingError("Unauthorized");
      return { userId };
    })
    .onUploadComplete(async ({ metadata, file }) => {
      // Register ownership ONLY from UploadThing's server-side callback, not
      // from a user-submitted URL or file key. This prevents deleting others'
      // uploads and avoids trusting arbitrary client-provided metadata.
      const { q } = await import("./neon/core.server");
      await q(
        `insert into public.media_assets (file_key, owner_id, public_url, purpose)
         values ($1, $2::uuid, $3, $4)
         on conflict (file_key) do nothing`,
        [file.key, metadata.userId, file.ufsUrl, purpose],
      );
      return { url: file.ufsUrl };
    });
}

const postVideo = f({video:{maxFileSize:"32MB",maxFileCount:1}}, {awaitServerData:true})
 .middleware(async({req,files})=>{
   const {getSessionUserId}=await import("./auth.server");
   const userId=await getSessionUserId(req.headers);
   if(!userId)throw new UploadThingError("Unauthorized");
   if(files.length!==1||!files[0])throw new UploadThingError("Choose one video");
   const error=validatePostVideo(files[0]);
   if(error)throw new UploadThingError(error);
   // Bound upload authorizations as well as publish requests using the post quota.
   try {await (await import("./neon/safety.server")).consumeSocialQuota(userId,"post");}
   catch {throw new UploadThingError("Video upload unavailable. Try again later.");}
   return {userId};
 })
 .onUploadComplete(async({metadata,file})=>{
   const {q}=await import("./neon/core.server");
   await q(`insert into public.media_assets(file_key,owner_id,public_url,purpose,media_kind)
     values($1,$2::uuid,$3,'media','video') on conflict(file_key) do nothing`,[file.key,metadata.userId,file.ufsUrl]);
   return {url:file.ufsUrl};
 });

export const uploadRouter = {
  postVideo,
  postImage: createImageUploader("media"),
  avatarImage: createImageUploader("avatars"),
  bannerImage: createImageUploader("banners"),
} satisfies FileRouter;

export type UploadRouter = typeof uploadRouter;

export function getUploadThingApi() {
  if (!process.env["UPLOADTHING_TOKEN"]) {
    throw new Error("UploadThing is not configured");
  }
  return new UTApi();
}
