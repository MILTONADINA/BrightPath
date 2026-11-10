-- BPA-ACADEMIC-STRUCTURE (feature 02): FR-005 effect intents.
-- Spec: features/feature-02-academic-structure.md (FR-005, INV-CONC-008/019).
--
-- Every effectful policy or definition mutation records one intent per
-- (tenant, school, operation, Idempotency-Key). The row binds the key to the
-- effect-defining digest of the request and stores the response that the
-- first successful attempt returned. A retry with the same key and digest
-- replays that response; the same key with a different digest is refused.
-- Additive only: no existing table or grant is changed.
BEGIN;

CREATE TABLE IF NOT EXISTS public.academic_effect_intents (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL,
  operation        text NOT NULL CHECK (operation IN (
    'ASSESSMENT_POLICY_PUBLISH',
    'ASSESSMENT_POLICY_SUPERSEDE',
    'ASSESSMENT_DEFINE',
    'ASSESSMENT_CHANGE'
  )),
  idempotency_key  text NOT NULL CHECK (char_length(idempotency_key) BETWEEN 8 AND 128),
  effect_digest    text NOT NULL CHECK (effect_digest ~ '^[0-9a-f]{64}$'),
  response         jsonb NOT NULL CHECK (jsonb_typeof(response) = 'object'),
  actor_id         uuid NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT academic_effect_intents_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE CASCADE,
  CONSTRAINT academic_effect_intents_key_key UNIQUE (tenant_id, organization_id, operation, idempotency_key)
);

ALTER TABLE public.academic_effect_intents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS academic_effect_intents_deny_direct ON public.academic_effect_intents;
CREATE POLICY academic_effect_intents_deny_direct ON public.academic_effect_intents
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- Backend (service_role) inserts and reads intents; intents are never updated or deleted.
REVOKE ALL ON public.academic_effect_intents FROM anon, authenticated;
REVOKE ALL ON public.academic_effect_intents FROM service_role;
GRANT SELECT, INSERT ON public.academic_effect_intents TO service_role;

COMMIT;
