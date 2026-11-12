-- BPB-API-REPLAY (feature 56): durable idempotency identity and external-effect boundary.
-- FR-001 / FR-008: expand idempotency_keys with the operation identity and retain_until
-- (all nullable; the contract phase enforces NOT NULL). FR-006 / FR-007: an external
-- effect is reserved (row + durable audit fact) before initiation, keyed one per intent.
-- Down: drop the two tables and the eight added columns; in-flight rows are never released.
BEGIN;

ALTER TABLE public.idempotency_keys
  ADD COLUMN IF NOT EXISTS catalogue_operation_id text,
  ADD COLUMN IF NOT EXISTS intent_id uuid,
  ADD COLUMN IF NOT EXISTS organization_id uuid,
  ADD COLUMN IF NOT EXISTS semantic_digest text,
  ADD COLUMN IF NOT EXISTS digest_version smallint,
  ADD COLUMN IF NOT EXISTS state text,
  ADD COLUMN IF NOT EXISTS effect_id uuid,
  ADD COLUMN IF NOT EXISTS retain_until timestamptz;

ALTER TABLE public.idempotency_keys
  DROP CONSTRAINT IF EXISTS idempotency_keys_state_check;
ALTER TABLE public.idempotency_keys
  ADD CONSTRAINT idempotency_keys_state_check
  CHECK (state IS NULL OR state IN ('PENDING', 'COMPLETED', 'INDETERMINATE', 'RECONCILED'));
ALTER TABLE public.idempotency_keys
  DROP CONSTRAINT IF EXISTS idempotency_keys_retain_until_check;
ALTER TABLE public.idempotency_keys
  ADD CONSTRAINT idempotency_keys_retain_until_check
  CHECK (retain_until IS NULL OR retain_until >= created_at);

CREATE INDEX IF NOT EXISTS idx_idempotency_keys_retain_until
  ON public.idempotency_keys (retain_until);
CREATE INDEX IF NOT EXISTS idx_idempotency_keys_tenant_intent
  ON public.idempotency_keys (tenant_id, intent_id);

CREATE TABLE IF NOT EXISTS public.api_replay_external_effects (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id        uuid NOT NULL,
  intent_id              uuid NOT NULL,
  catalogue_operation_id text NOT NULL CHECK (btrim(catalogue_operation_id) <> ''),
  actor_id               uuid NOT NULL,
  provider               text NOT NULL CHECK (btrim(provider) <> ''),
  state                  text NOT NULL CHECK (state IN ('RESERVED', 'INDETERMINATE', 'CONFIRMED', 'FAILED')),
  provider_reference     text,
  headroom_reservation   text NOT NULL CHECK (btrim(headroom_reservation) <> ''),
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  reconciled_at          timestamptz,
  reconciled_by          uuid,
  CONSTRAINT api_replay_external_effects_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT api_replay_external_effects_scope_key UNIQUE (tenant_id, organization_id, id)
);

CREATE INDEX IF NOT EXISTS idx_api_replay_effects_state_keyset
  ON public.api_replay_external_effects (tenant_id, organization_id, state, created_at, id);

CREATE TABLE IF NOT EXISTS public.api_replay_effect_events (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  effect_id       uuid NOT NULL,
  event           text NOT NULL CHECK (event IN (
    'idempotency.reserved', 'idempotency.replayed', 'idempotency.conflict',
    'idempotency.indeterminate', 'idempotency.reconciled', 'idempotency.denied')),
  actor_id        uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT api_replay_effect_events_effect_fk FOREIGN KEY (tenant_id, organization_id, effect_id)
    REFERENCES public.api_replay_external_effects (tenant_id, organization_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_api_replay_effect_events_effect
  ON public.api_replay_effect_events (tenant_id, organization_id, effect_id, created_at);

ALTER TABLE public.api_replay_external_effects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_replay_effect_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS api_replay_external_effects_deny_direct ON public.api_replay_external_effects;
CREATE POLICY api_replay_external_effects_deny_direct ON public.api_replay_external_effects
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS api_replay_effect_events_deny_direct ON public.api_replay_effect_events;
CREATE POLICY api_replay_effect_events_deny_direct ON public.api_replay_effect_events
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
