-- BP-ACADEMIC-CALENDAR-001 / BP-ACADEMIC-COHORT-001 / BP-ACADEMIC-ASSIGNMENT-001
-- (FR-001, FR-003, FR-005; feature-31-record-boundaries.md).
--
-- Every academic version mutation takes a client intent_id. This append-only
-- ledger binds one intent to exactly one operation, one request digest and one
-- resulting version id within one school. A retry with the same intent and digest
-- returns that result; the same intent with a different digest is a conflict.
-- No second version is created for a replayed intent.
BEGIN;

CREATE TABLE IF NOT EXISTS public.academic_version_intents (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL,
  intent_id        uuid NOT NULL,
  operation        text NOT NULL CHECK (operation IN (
    'CALENDAR_DRAFT_CREATE',
    'CALENDAR_PUBLISH',
    'COHORT_CREATE',
    'COHORT_SUPERSEDE',
    'ASSIGNMENT_CREATE',
    'ASSIGNMENT_SUPERSEDE'
  )),
  request_digest   text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  result_id        uuid NOT NULL,
  created_by       uuid NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT academic_version_intents_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT academic_version_intents_scope_key UNIQUE (tenant_id, organization_id, intent_id)
);

-- Append-only: an intent is never updated, deleted or truncated.
CREATE OR REPLACE FUNCTION public.bp_academic_intent_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'academic.intent_append_only' USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS academic_version_intents_append_only ON public.academic_version_intents;
CREATE TRIGGER academic_version_intents_append_only
  BEFORE UPDATE OR DELETE ON public.academic_version_intents
  FOR EACH ROW EXECUTE FUNCTION public.bp_academic_intent_append_only_guard();

DROP TRIGGER IF EXISTS academic_version_intents_no_truncate ON public.academic_version_intents;
CREATE TRIGGER academic_version_intents_no_truncate
  BEFORE TRUNCATE ON public.academic_version_intents
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_academic_intent_append_only_guard();

ALTER TABLE public.academic_version_intents ENABLE ROW LEVEL SECURITY;

-- Direct client access is denied; NestJS (service_role) is the only writer.
DROP POLICY IF EXISTS academic_version_intents_deny_direct ON public.academic_version_intents;
CREATE POLICY academic_version_intents_deny_direct ON public.academic_version_intents
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
