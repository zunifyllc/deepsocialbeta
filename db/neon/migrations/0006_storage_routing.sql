-- Control-plane state, immutable per-slot app binding, and audit trail.
CREATE TABLE IF NOT EXISTS public.storage_slot_bindings (
  slot smallint PRIMARY KEY CHECK(slot BETWEEN 1 AND 21),
  app_id text NOT NULL UNIQUE,
  bound_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.storage_routing_state (
  singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
  active_slot smallint NOT NULL DEFAULT 1 CHECK(active_slot BETWEEN 1 AND 21),
  version integer NOT NULL DEFAULT 0 CHECK(version >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.storage_routing_state(singleton) VALUES(true) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS public.storage_switch_history (
  version integer PRIMARY KEY,
  from_slot smallint NOT NULL CHECK(from_slot BETWEEN 1 AND 21),
  to_slot smallint NOT NULL CHECK(to_slot BETWEEN 1 AND 21),
  actor_id uuid NOT NULL,
  switched_at timestamptz NOT NULL DEFAULT now(),
  CHECK(from_slot <> to_slot)
);
ALTER TABLE public.storage_slot_bindings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.storage_routing_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.storage_switch_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.storage_slot_bindings,public.storage_routing_state,public.storage_switch_history FROM PUBLIC;
