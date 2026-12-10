-- Audit trail for admin actions on the two official DeepSocial pages and 50 managed pages.
CREATE TABLE IF NOT EXISTS public.admin_managed_account_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  target_profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  action text NOT NULL CHECK (action IN ('profile.update','post.create','post.edit','post.delete')),
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS admin_managed_account_actions_target_created_idx
  ON public.admin_managed_account_actions(target_profile_id, created_at DESC);
CREATE INDEX IF NOT EXISTS admin_managed_account_actions_actor_created_idx
  ON public.admin_managed_account_actions(actor_id, created_at DESC);
