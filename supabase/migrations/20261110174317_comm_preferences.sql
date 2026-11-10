-- BP-COMMS-PREFERENCE-001 (features/feature-09 FR-012).
-- A person sets one channel-and-purpose preference. Rows are append-only versions:
-- opting out, withdrawing consent and re-subscribing each add a new version and never
-- erase an earlier one, so the evidence stays. The current preference is the highest
-- version whose effective_at has passed. A queued job rechecks it at the provider
-- effect (the outbox worker). Only the person (the guardian's own user) writes a row;
-- the actor comes from the server-derived session. Each write has its audit row in the
-- same transaction (service layer).
BEGIN;

CREATE TABLE IF NOT EXISTS public.comm_preferences (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  person_ref      uuid NOT NULL,
  purpose         text NOT NULL CHECK (char_length(purpose) BETWEEN 1 AND 64),
  channel         text NOT NULL CHECK (channel IN ('sms')),
  state           text NOT NULL CHECK (state IN ('opted_in', 'opted_out')),
  basis           text NOT NULL CHECK (basis IN ('consent')),
  effective_at    timestamptz NOT NULL,
  version         integer NOT NULL CHECK (version >= 1),
  intent_id       uuid NOT NULL,
  request_digest  text NOT NULL CHECK (char_length(request_digest) = 64),
  actor_id        uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT comm_preferences_version_key
    UNIQUE (tenant_id, person_ref, purpose, channel, version),
  CONSTRAINT comm_preferences_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS comm_preferences_current_idx
  ON public.comm_preferences (tenant_id, person_ref, purpose, channel, version DESC);

-- Client roles get no direct access; the NestJS backend (service_role) is the only
-- reader and writer and predicates every query on tenant.
ALTER TABLE public.comm_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS comm_preferences_deny_direct ON public.comm_preferences;
CREATE POLICY comm_preferences_deny_direct ON public.comm_preferences
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
