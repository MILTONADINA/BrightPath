-- FR-025 / US-90.13 (BP-BLUEPRINT-0591-001): recognition fields reach a transcript only
-- when an approved award decision, the learner's granted consent and the issuer's
-- disclosure policy all permit them. Both tables are append-only; the latest row
-- per key is the one in force. Backend-only (service_role bypasses RLS); client roles
-- are denied by default.
BEGIN;

CREATE TABLE IF NOT EXISTS public.transcript_award_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  award_code text NOT NULL CHECK (length(btrim(award_code)) > 0 AND length(award_code) <= 100),
  status text NOT NULL CHECK (status IN ('approved', 'pending', 'withdrawn')),
  consent text NOT NULL CHECK (consent IN ('granted', 'not_recorded', 'withdrawn')),
  intent_id uuid NOT NULL,
  recorded_seq bigserial NOT NULL,
  recorded_by uuid NOT NULL REFERENCES public.users(id) ON DELETE NO ACTION,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT transcript_award_decisions_intent_unique UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS transcript_award_decisions_student_idx
  ON public.transcript_award_decisions (tenant_id, student_id, award_code, recorded_seq);

CREATE INDEX IF NOT EXISTS transcript_award_decisions_recorded_by_fk_idx
  ON public.transcript_award_decisions (recorded_by);

CREATE TABLE IF NOT EXISTS public.transcript_disclosure_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  issuer_id text NOT NULL CHECK (length(btrim(issuer_id)) > 0 AND length(issuer_id) <= 100),
  schema_version integer NOT NULL CHECK (schema_version >= 1),
  intent_id uuid NOT NULL,
  disclosed_recognition_fields text[] NOT NULL DEFAULT '{}',
  approved_by uuid NOT NULL REFERENCES public.users(id) ON DELETE NO ACTION,
  approved_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT transcript_disclosure_policies_version_unique UNIQUE (tenant_id, issuer_id, schema_version),
  CONSTRAINT transcript_disclosure_policies_intent_unique UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS transcript_disclosure_policies_approved_by_fk_idx
  ON public.transcript_disclosure_policies (approved_by);

CREATE OR REPLACE FUNCTION public.transcript_recognition_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION '% rows are append-only', TG_TABLE_NAME
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS transcript_award_decisions_append_only_guard ON public.transcript_award_decisions;
CREATE TRIGGER transcript_award_decisions_append_only_guard
  BEFORE UPDATE OR DELETE ON public.transcript_award_decisions
  FOR EACH ROW EXECUTE FUNCTION public.transcript_recognition_append_only();

DROP TRIGGER IF EXISTS transcript_disclosure_policies_append_only_guard ON public.transcript_disclosure_policies;
CREATE TRIGGER transcript_disclosure_policies_append_only_guard
  BEFORE UPDATE OR DELETE ON public.transcript_disclosure_policies
  FOR EACH ROW EXECUTE FUNCTION public.transcript_recognition_append_only();

ALTER TABLE public.transcript_award_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transcript_disclosure_policies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS transcript_award_decisions_deny_direct ON public.transcript_award_decisions;
CREATE POLICY transcript_award_decisions_deny_direct ON public.transcript_award_decisions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS transcript_disclosure_policies_deny_direct ON public.transcript_disclosure_policies;
CREATE POLICY transcript_disclosure_policies_deny_direct ON public.transcript_disclosure_policies
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.transcript_award_decisions FROM anon, authenticated;
REVOKE ALL ON public.transcript_disclosure_policies FROM anon, authenticated;

COMMIT;
