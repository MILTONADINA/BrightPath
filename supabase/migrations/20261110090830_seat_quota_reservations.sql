-- feature-36 FR-002 (BP-QUOTA-RESERVATION-001).
--
-- quota_reservations holds one unit of a tenant seat counter (students or
-- staff) from the moment a create sink fences the cap until the outcome is
-- known. HELD units count against the cap, so an ambiguous external effect
-- keeps its unit. A HELD unit can be released only with an outcome proof that
-- the effect did not take place; it is never released by a timeout or by a
-- lost response alone. COMMITTED names the created row. Rows are never
-- deleted; the same intent_id replays to the same row.
BEGIN;

CREATE TABLE IF NOT EXISTS public.quota_reservations (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  counter_key    text NOT NULL CHECK (counter_key IN ('max_students', 'max_staff')),
  units          integer NOT NULL DEFAULT 1 CHECK (units = 1),
  state          text NOT NULL CHECK (state IN ('HELD', 'COMMITTED', 'RELEASED')),
  intent_id      uuid NOT NULL,
  outcome_ref    text,
  release_proof  text CHECK (release_proof IN ('ROLLED_BACK', 'NOT_EFFECTED')),
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT quota_reservations_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT quota_reservations_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT quota_reservations_committed_ck CHECK (
    state <> 'COMMITTED' OR (outcome_ref IS NOT NULL AND btrim(outcome_ref) <> '')
  ),
  CONSTRAINT quota_reservations_released_ck CHECK (
    state <> 'RELEASED' OR release_proof IS NOT NULL
  )
);

CREATE INDEX IF NOT EXISTS quota_reservations_held_idx
  ON public.quota_reservations (tenant_id, counter_key)
  WHERE state = 'HELD';

ALTER TABLE public.quota_reservations ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.quota_reservations FROM anon, authenticated;

DROP POLICY IF EXISTS quota_reservations_deny_direct ON public.quota_reservations;
CREATE POLICY quota_reservations_deny_direct ON public.quota_reservations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
