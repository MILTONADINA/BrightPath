-- BP-LEARNER-ONBOARD-BATCH-001 (owner decision O-22-5 / LB-06-F01 Path 1; K14
-- ruling: learner-only onboarding, membership stays with BP-ENROLMENT-CREATE-001).
-- One row per client-supplied learner intent. A batch commits in bounded
-- chunks; each committed learner is recorded here in the same transaction, so a
-- restarted batch resolves already-committed items by intent (no duplicate
-- learner) while uncommitted items are created independently.
BEGIN;

CREATE TABLE IF NOT EXISTS public.learner_onboarding_intents (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  intent_id       uuid NOT NULL,
  student_id      uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  payload_digest  text NOT NULL CHECK (btrim(payload_digest) <> ''),
  created_by      uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  -- An intent is recorded once per tenant; a replay cannot create a second learner.
  CONSTRAINT learner_onboarding_intents_tenant_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS idx_learner_onboarding_intents_student
  ON public.learner_onboarding_intents (student_id);

-- Client roles get no direct access; the NestJS backend (service_role) is the
-- only reader and writer, and it predicates every query on tenant and school.
ALTER TABLE public.learner_onboarding_intents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS learner_onboarding_intents_deny_direct ON public.learner_onboarding_intents;
CREATE POLICY learner_onboarding_intents_deny_direct ON public.learner_onboarding_intents
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
