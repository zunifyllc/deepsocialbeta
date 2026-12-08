-- Preserve all media URLs, keys, ownership, and existing provider connections.
-- Historical rows belong to primary slot 01; their app identity is not inferred.
ALTER TABLE public.media_assets
  ADD COLUMN IF NOT EXISTS storage_slot smallint NOT NULL DEFAULT 1 CHECK (storage_slot BETWEEN 1 AND 21),
  ADD COLUMN IF NOT EXISTS storage_app_id text;
CREATE INDEX IF NOT EXISTS idx_media_assets_storage_slot ON public.media_assets(storage_slot);
