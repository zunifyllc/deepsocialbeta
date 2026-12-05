-- Additive, no existing data modified.
CREATE TABLE IF NOT EXISTS public.post_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  post_id uuid REFERENCES public.posts(id) ON DELETE SET NULL,
  reason text NOT NULL CHECK (reason IN ('spam','harassment','hate','violence','sexual_content','other')),
  details text NOT NULL DEFAULT '' CHECK (char_length(details)<=500),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','reviewed','dismissed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  UNIQUE(reporter_id,post_id)
);
CREATE INDEX IF NOT EXISTS post_reports_status_created_idx ON public.post_reports(status, created_at DESC);
