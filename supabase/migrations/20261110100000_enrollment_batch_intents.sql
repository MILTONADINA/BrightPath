-- BP-ENROLMENT-CREATE-001 batch (K14 third row: membership per item, restartable).
-- One row per membership a batch committed. The intent is tenant-unique, so a
-- restarted batch resolves an already-committed item to its membership and never
-- creates a second one. The membership and its intent commit in one transaction.
BEGIN;

CREATE TABLE IF NOT EXISTS public.enrollment_batch_intents (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  intent_id       uuid NOT NULL,
  enrollment_id   uuid NOT NULL REFERENCES public.student_enrollments(id) ON DELETE CASCADE,
  payload_digest  text NOT NULL CHECK (btrim(payload_digest) <> ''),
  created_by      uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  -- An intent is recorded once per tenant; a replay cannot create a second membership.
  CONSTRAINT enrollment_batch_intents_tenant_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS idx_enrollment_batch_intents_enrollment
  ON public.enrollment_batch_intents (enrollment_id);

-- Client roles get no direct access; the NestJS backend (service_role) is the
-- only reader and writer, and it predicates every query on tenant and school.
ALTER TABLE public.enrollment_batch_intents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS enrollment_batch_intents_deny_direct ON public.enrollment_batch_intents;
CREATE POLICY enrollment_batch_intents_deny_direct ON public.enrollment_batch_intents
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
