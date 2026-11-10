-- FR-014 / US-87.8 (BP-BLUEPRINT-0570-001): exam eligibility is a decision over
-- an approved, versioned policy only. The policy references decision kinds; it
-- carries no numeric attendance threshold, debt bar or good-standing rule.
-- A separately approved service restriction is least-impact (exam sitting only),
-- carries notice, and is appealable. Nothing here rewrites academic eligibility.

CREATE TABLE IF NOT EXISTS public.university_exam_eligibility_policy_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  policy_version integer NOT NULL,
  rule_refs text[] NOT NULL DEFAULT '{}',
  notice_text text NOT NULL,
  recorded_by text NOT NULL,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT university_exam_eligibility_policy_version_positive
    CHECK (policy_version >= 1),
  CONSTRAINT university_exam_eligibility_policy_rules_known
    CHECK (rule_refs <@ ARRAY['attendance_decision', 'prerequisite_decision', 'attempt_decision', 'accommodation_decision', 'administrative_decision']::text[]),
  CONSTRAINT university_exam_eligibility_policy_notice_bounded
    CHECK (char_length(notice_text) BETWEEN 1 AND 500)
);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_eligibility_policy_version_key
  ON public.university_exam_eligibility_policy_versions (tenant_id, policy_version);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_eligibility_policy_intent_key
  ON public.university_exam_eligibility_policy_versions (tenant_id, intent_id);

ALTER TABLE public.university_exam_eligibility_policy_versions ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.university_exam_restrictions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  registration_id uuid NOT NULL,
  policy_version integer NOT NULL,
  restriction_scope text NOT NULL,
  restriction_status text NOT NULL DEFAULT 'in_effect',
  notice_text text NOT NULL,
  approval_ref text NOT NULL,
  recorded_by text NOT NULL,
  intent_id uuid NOT NULL,
  appeal_reason text NULL,
  appealed_by text NULL,
  appeal_intent_id uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT university_exam_restrictions_registration_fk
    FOREIGN KEY (registration_id, tenant_id)
    REFERENCES public.university_exam_registrations (id, tenant_id),
  CONSTRAINT university_exam_restrictions_policy_fk
    FOREIGN KEY (tenant_id, policy_version)
    REFERENCES public.university_exam_eligibility_policy_versions (tenant_id, policy_version),
  CONSTRAINT university_exam_restrictions_scope_least_impact
    CHECK (restriction_scope = 'exam_sitting_only'),
  CONSTRAINT university_exam_restrictions_status_known
    CHECK (restriction_status IN ('in_effect', 'under_appeal', 'lifted')),
  CONSTRAINT university_exam_restrictions_notice_bounded
    CHECK (char_length(notice_text) BETWEEN 1 AND 500),
  CONSTRAINT university_exam_restrictions_approval_bounded
    CHECK (char_length(approval_ref) BETWEEN 1 AND 120),
  CONSTRAINT university_exam_restrictions_appeal_complete
    CHECK ((appeal_reason IS NULL AND appealed_by IS NULL AND appeal_intent_id IS NULL)
      OR (appeal_reason IS NOT NULL AND appealed_by IS NOT NULL AND appeal_intent_id IS NOT NULL))
);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_restrictions_intent_key
  ON public.university_exam_restrictions (tenant_id, intent_id);

-- One effect per appeal intent within a tenant; a replayed appeal returns the winner.
CREATE UNIQUE INDEX IF NOT EXISTS university_exam_restrictions_appeal_intent_key
  ON public.university_exam_restrictions (tenant_id, appeal_intent_id)
  WHERE appeal_intent_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS university_exam_restrictions_registration_idx
  ON public.university_exam_restrictions (tenant_id, registration_id);

ALTER TABLE public.university_exam_restrictions ENABLE ROW LEVEL SECURITY;
