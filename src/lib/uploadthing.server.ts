// UploadThing v7 file router. This module is server-only and never ships
// the UPLOADTHING_TOKEN to browsers.
import { createUploadthing, UploadThingError, UTApi } from "uploadthing/server";
import type { FileRouter } from "uploadthing/server";
import { validatePostVideo } from "./video-rules";
import { getStorageCredential } from "./storage-resource.server";

const f = createUploadthing();
import { authorizeStorageUpload, validateStorageCallback } from "./storage-routing.server";

type UploadPurpose = "media" | "avatars" | "banners";

function createImageUploader(purpose: UploadPurpose, slot: number) {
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
      const storageAppId = await authorizeStorageUpload(slot);
      return { userId, storageSlot: slot, storageAppId };
    })
    .onUploadComplete(async ({ metadata, file }) => {
      // Register ownership ONLY from UploadThing's server-side callback, not
      // from a user-submitted URL or file key. This prevents deleting others'
      // uploads and avoids trusting arbitrary client-provided metadata.
      await validateStorageCallback(slot, metadata.storageSlot, metadata.storageAppId);
      const { q } = await import("./neon/core.server");
      await q(
        `insert into public.media_assets (file_key, owner_id, public_url, purpose, storage_slot, storage_app_id)
         values ($1, $2::uuid, $3, $4, $5, $6)
         on conflict (file_key) do nothing`,
        [file.key, metadata.userId, file.ufsUrl, purpose, slot, metadata.storageAppId ?? getStorageCredential(1).appId],
      );
      return { url: file.ufsUrl };
    });
}

function createVideoUploader(slot: number) { return f({video:{maxFileSize:"32MB",maxFileCount:1}}, {awaitServerData:true})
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
   const storageAppId = await authorizeStorageUpload(slot);
   return {userId, storageSlot: slot, storageAppId};
 })
 .onUploadComplete(async({metadata,file})=>{
   await validateStorageCallback(slot, metadata.storageSlot, metadata.storageAppId);
   const {q}=await import("./neon/core.server");
   await q(`insert into public.media_assets(file_key,owner_id,public_url,purpose,media_kind,storage_slot,storage_app_id)
     values($1,$2::uuid,$3,'media','video',$4,$5) on conflict(file_key) do nothing`,[file.key,metadata.userId,file.ufsUrl,metadata.storageSlot ?? 1,metadata.storageAppId ?? getStorageCredential(1).appId]);
   return {url:file.ufsUrl};
 }); }

export function makeUploadRouter(slot: number) {
  return {
    postVideo: createVideoUploader(slot),
    postImage: createImageUploader("media", slot),
    avatarImage: createImageUploader("avatars", slot),
    bannerImage: createImageUploader("banners", slot),
  } satisfies FileRouter;
}
export const uploadRouter = makeUploadRouter(1);

export type UploadRouter = typeof uploadRouter;

export function getUploadThingApi(slot = 1, expectedAppId?: string | null) {
  return new UTApi({ token: getStorageCredential(slot, expectedAppId).token });
}
