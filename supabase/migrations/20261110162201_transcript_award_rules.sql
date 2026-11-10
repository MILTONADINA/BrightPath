-- FR-021 / US-90.11 (BP-BLUEPRINT-0589-001): recognition is a versioned award projection
-- under an approved rule. A rule states every element (eligibility, exclusions, ties,
-- correction, consent, audience, publication) from a closed vocabulary; a missing element
-- cannot be stored. A projection is derived from an award decision only: a GPA value is
-- not an input, so reaching a GPA publishes nothing. Publication is only to the rule's
-- exact audience. Both tables are append-only and backend-only (service_role bypasses RLS).
BEGIN;

CREATE TABLE IF NOT EXISTS public.transcript_award_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  award_code text NOT NULL CHECK (length(btrim(award_code)) BETWEEN 1 AND 100),
  rule_version_no integer NOT NULL CHECK (rule_version_no >= 1),
  intent_id uuid NOT NULL,
  eligibility text NOT NULL CHECK (eligibility IN ('approved_award_decision')),
  exclusions text NOT NULL CHECK (exclusions IN ('withdrawn_or_pending')),
  ties text NOT NULL CHECK (ties IN ('not_ranked')),
  correction text NOT NULL CHECK (correction IN ('linked_correction')),
  consent text NOT NULL CHECK (consent IN ('granted_required')),
  audience text NOT NULL CHECK (audience IN ('issuer_transcript')),
  publication text NOT NULL CHECK (publication IN ('on_approved_decision')),
  approved_by uuid NOT NULL REFERENCES public.users(id) ON DELETE NO ACTION,
  approved_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT transcript_award_rules_intent_unique UNIQUE (tenant_id, intent_id),
  CONSTRAINT transcript_award_rules_version_unique UNIQUE (tenant_id, award_code, rule_version_no)
);

CREATE INDEX IF NOT EXISTS transcript_award_rules_approved_by_fk_idx
  ON public.transcript_award_rules (approved_by);

CREATE TABLE IF NOT EXISTS public.transcript_award_projections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  award_code text NOT NULL,
  projection_no integer NOT NULL CHECK (projection_no >= 1),
  intent_id uuid NOT NULL,
  rule_version_no integer NOT NULL,
  decision_id uuid NOT NULL REFERENCES public.transcript_award_decisions(id) ON DELETE NO ACTION,
  outcome text NOT NULL CHECK (outcome IN ('recognised', 'withheld')),
  withheld_reason text CHECK (withheld_reason IN ('no_approved_award', 'consent_not_granted')),
  audience text NOT NULL CHECK (audience IN ('issuer_transcript')),
  published boolean NOT NULL,
  created_by uuid NOT NULL REFERENCES public.users(id) ON DELETE NO ACTION,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT transcript_award_projections_rule_fk
    FOREIGN KEY (tenant_id, award_code, rule_version_no)
    REFERENCES public.transcript_award_rules (tenant_id, award_code, rule_version_no)
    ON DELETE NO ACTION,
  CONSTRAINT transcript_award_projections_outcome_shape CHECK (
    (outcome = 'recognised' AND published AND withheld_reason IS NULL)
    OR (outcome = 'withheld' AND NOT published AND withheld_reason IS NOT NULL)
  ),
  CONSTRAINT transcript_award_projections_intent_unique UNIQUE (tenant_id, intent_id),
  CONSTRAINT transcript_award_projections_version_unique UNIQUE (tenant_id, student_id, award_code, projection_no)
);

CREATE INDEX IF NOT EXISTS transcript_award_projections_student_fk_idx
  ON public.transcript_award_projections (student_id);
CREATE INDEX IF NOT EXISTS transcript_award_projections_decision_fk_idx
  ON public.transcript_award_projections (decision_id);
CREATE INDEX IF NOT EXISTS transcript_award_projections_created_by_fk_idx
  ON public.transcript_award_projections (created_by);

CREATE OR REPLACE FUNCTION public.transcript_award_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'transcript award rows are append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS transcript_award_rules_append_only_guard ON public.transcript_award_rules;
CREATE TRIGGER transcript_award_rules_append_only_guard
  BEFORE UPDATE OR DELETE ON public.transcript_award_rules
  FOR EACH ROW EXECUTE FUNCTION public.transcript_award_append_only();

DROP TRIGGER IF EXISTS transcript_award_projections_append_only_guard ON public.transcript_award_projections;
CREATE TRIGGER transcript_award_projections_append_only_guard
  BEFORE UPDATE OR DELETE ON public.transcript_award_projections
  FOR EACH ROW EXECUTE FUNCTION public.transcript_award_append_only();

ALTER TABLE public.transcript_award_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transcript_award_projections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS transcript_award_rules_deny_direct ON public.transcript_award_rules;
CREATE POLICY transcript_award_rules_deny_direct ON public.transcript_award_rules
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS transcript_award_projections_deny_direct ON public.transcript_award_projections;
CREATE POLICY transcript_award_projections_deny_direct ON public.transcript_award_projections
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.transcript_award_rules FROM anon, authenticated;
REVOKE ALL ON public.transcript_award_projections FROM anon, authenticated;

COMMIT;
