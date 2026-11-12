-- BP-BLUEPRINT-0506-001 (FR-006 / US-88.4).
-- Prerequisite decisions from immutable rule and achievement versions.
-- tertiary_achievement_evidence: immutable learner achievement versions (published or not,
--   passed or not, optional transfer equivalency); a correction is a new version, never an update.
--   No grade list is stored or assumed: the results authority records whether it passed.
-- tertiary_prerequisite_waivers: an approved waiver names the rule version it was granted under.
-- tertiary_prerequisite_decisions: one explainable record per evaluation with the rule version,
--   catalogue versions and the exact evidence that produced each outcome.
BEGIN;

CREATE TABLE IF NOT EXISTS public.tertiary_achievement_evidence (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id               uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id         uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  student_id              uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  course_key              varchar(64) NOT NULL CHECK (btrim(course_key) <> ''),
  achievement_version     integer NOT NULL CHECK (achievement_version >= 1),
  grade_state             varchar(16) NOT NULL CHECK (grade_state IN ('published', 'unpublished')),
  passed                  boolean NOT NULL,
  transfer_equivalency_id varchar(64),
  transfer_corrected      boolean NOT NULL DEFAULT false,
  created_at              timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_achievement_evidence_version_key UNIQUE (tenant_id, organization_id, student_id, course_key, achievement_version)
);

CREATE TABLE IF NOT EXISTS public.tertiary_prerequisite_waivers (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  student_id         uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  course_key         varchar(64) NOT NULL CHECK (btrim(course_key) <> ''),
  rule_version       integer NOT NULL CHECK (rule_version >= 1),
  approved           boolean NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_prerequisite_waivers_key UNIQUE (tenant_id, organization_id, student_id, course_key, rule_version)
);

CREATE TABLE IF NOT EXISTS public.tertiary_prerequisite_decisions (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                 uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id           uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  student_id                uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  course_key                varchar(64) NOT NULL CHECK (btrim(course_key) <> ''),
  course_version            integer NOT NULL CHECK (course_version >= 1),
  catalogue_version         integer NOT NULL CHECK (catalogue_version >= 0),
  live_catalogue_version    integer NOT NULL CHECK (live_catalogue_version >= 0),
  outcome                   varchar(24) NOT NULL CHECK (outcome IN ('met', 'unmet', 'waived', 'appeal_required', 'stale_catalogue')),
  decisions                 jsonb NOT NULL CHECK (jsonb_typeof(decisions) = 'array'),
  intent_id                 varchar(128) NOT NULL CHECK (btrim(intent_id) <> ''),
  actor_id                  uuid NOT NULL,
  created_at                timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_prerequisite_decisions_intent_key UNIQUE (tenant_id, intent_id)
);

ALTER TABLE public.tertiary_achievement_evidence ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_achievement_evidence_deny_direct ON public.tertiary_achievement_evidence;
CREATE POLICY tertiary_achievement_evidence_deny_direct ON public.tertiary_achievement_evidence
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.tertiary_prerequisite_waivers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_prerequisite_waivers_deny_direct ON public.tertiary_prerequisite_waivers;
CREATE POLICY tertiary_prerequisite_waivers_deny_direct ON public.tertiary_prerequisite_waivers
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.tertiary_prerequisite_decisions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_prerequisite_decisions_deny_direct ON public.tertiary_prerequisite_decisions;
CREATE POLICY tertiary_prerequisite_decisions_deny_direct ON public.tertiary_prerequisite_decisions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
