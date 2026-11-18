-- FR-020 / US-87.11 (BP-BLUEPRINT-0576-001): small-cohort suppression is an
-- institution policy with counsel (open question LB-08 in feature 87), so it is
-- a versioned record with NO default. Reports refuse with POLICY_MISSING until a
-- version is configured. Append-only; a new version supersedes the prior one.

CREATE TABLE IF NOT EXISTS public.university_exam_report_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  policy_version integer NOT NULL,
  min_cohort_size integer NOT NULL,
  recorded_by text NOT NULL,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT university_exam_report_policies_version_positive
    CHECK (policy_version >= 1),
  CONSTRAINT university_exam_report_policies_cohort_bounded
    CHECK (min_cohort_size BETWEEN 2 AND 1000)
);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_report_policies_version_key
  ON public.university_exam_report_policies (tenant_id, policy_version);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_report_policies_intent_key
  ON public.university_exam_report_policies (tenant_id, intent_id);

ALTER TABLE public.university_exam_report_policies ENABLE ROW LEVEL SECURITY;
