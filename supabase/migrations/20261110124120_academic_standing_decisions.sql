-- FR-023 / US-90.12 (BP-BLUEPRINT-0590-001): academic standing is a reasoned, versioned,
-- appealable decision by an authorized actor. It is never derived from a cached GPA.
-- Each decision records its programme rule reference, evidence reference, reason, notice
-- and appeal deadline. Rows are append-only (a later decision supersedes by decision_no).
-- Backend-only (service_role bypasses RLS); client roles are denied by default.
BEGIN;

CREATE TABLE IF NOT EXISTS public.academic_standing_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  intent_id uuid NOT NULL,
  decision_no integer NOT NULL CHECK (decision_no >= 1),
  standing_code text NOT NULL CHECK (
    standing_code IN (
      'good_standing',
      'reduced_load',
      'probation',
      'support_action',
      'discontinuation'
    )
  ),
  programme_rule_ref text NOT NULL CHECK (length(btrim(programme_rule_ref)) BETWEEN 1 AND 200),
  evidence_ref text NOT NULL CHECK (length(btrim(evidence_ref)) BETWEEN 1 AND 500),
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 2000),
  notice_issued_at timestamptz NOT NULL,
  appeal_deadline timestamptz NOT NULL,
  decided_by uuid NOT NULL REFERENCES public.users(id) ON DELETE NO ACTION,
  decided_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT academic_standing_decisions_notice_before_appeal
    CHECK (appeal_deadline > notice_issued_at),
  CONSTRAINT academic_standing_decisions_intent_unique UNIQUE (tenant_id, intent_id),
  CONSTRAINT academic_standing_decisions_version_unique UNIQUE (tenant_id, student_id, decision_no)
);

CREATE INDEX IF NOT EXISTS academic_standing_decisions_decided_by_fk_idx
  ON public.academic_standing_decisions (decided_by);

CREATE OR REPLACE FUNCTION public.academic_standing_decisions_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'academic_standing_decisions rows are append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS academic_standing_decisions_append_only_guard
  ON public.academic_standing_decisions;
CREATE TRIGGER academic_standing_decisions_append_only_guard
  BEFORE UPDATE OR DELETE ON public.academic_standing_decisions
  FOR EACH ROW EXECUTE FUNCTION public.academic_standing_decisions_append_only();

ALTER TABLE public.academic_standing_decisions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS academic_standing_decisions_deny_direct ON public.academic_standing_decisions;
CREATE POLICY academic_standing_decisions_deny_direct ON public.academic_standing_decisions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.academic_standing_decisions FROM anon, authenticated;

COMMIT;
