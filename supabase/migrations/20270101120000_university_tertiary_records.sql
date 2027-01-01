-- J150, J151, J155, J156: lecturer qualifications, delivery providers,
-- achievement evidence and prerequisite waivers are drafted by one named person
-- and published by another, through the J160 draft, ending and intent tables.
-- A published row carries its draft, subject and version; a withdrawal keeps
-- who and why and the row stays.
-- Review declarations (gate 73)
-- Restore path: additive columns, a wider family check and three unique keys
--   narrowed to live rows. Reversal is a new migration that drops the columns
--   and restores the keys; drafts of the four families must be removed first.
-- End of review declarations.
BEGIN;

ALTER TABLE public.tvet_rule_drafts
  DROP CONSTRAINT IF EXISTS tvet_rule_drafts_family_check;
ALTER TABLE public.tvet_rule_drafts
  ADD CONSTRAINT tvet_rule_drafts_family_check CHECK (family IN
    ('regulator_authority', 'accreditor_vocabulary', 'certification_rule',
     'lecturer_qualification', 'delivery_provider', 'achievement_evidence',
     'prerequisite_waiver'));

ALTER TABLE public.tertiary_lecturer_qualifications
  ADD COLUMN IF NOT EXISTS draft_id uuid,
  ADD COLUMN IF NOT EXISTS subject_id uuid,
  ADD COLUMN IF NOT EXISTS version_no integer,
  ADD COLUMN IF NOT EXISTS withdrawn_at timestamptz,
  ADD COLUMN IF NOT EXISTS withdrawn_by uuid REFERENCES public.users(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS withdrawal_reason text;
ALTER TABLE public.tertiary_delivery_providers
  ADD COLUMN IF NOT EXISTS draft_id uuid,
  ADD COLUMN IF NOT EXISTS subject_id uuid,
  ADD COLUMN IF NOT EXISTS version_no integer,
  ADD COLUMN IF NOT EXISTS withdrawn_by uuid REFERENCES public.users(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS withdrawal_reason text;
ALTER TABLE public.tertiary_achievement_evidence
  ADD COLUMN IF NOT EXISTS draft_id uuid,
  ADD COLUMN IF NOT EXISTS subject_id uuid,
  ADD COLUMN IF NOT EXISTS withdrawn_at timestamptz,
  ADD COLUMN IF NOT EXISTS withdrawn_by uuid REFERENCES public.users(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS withdrawal_reason text;
ALTER TABLE public.tertiary_prerequisite_waivers
  ADD COLUMN IF NOT EXISTS draft_id uuid,
  ADD COLUMN IF NOT EXISTS subject_id uuid,
  ADD COLUMN IF NOT EXISTS version_no integer,
  ADD COLUMN IF NOT EXISTS withdrawn_at timestamptz,
  ADD COLUMN IF NOT EXISTS withdrawn_by uuid REFERENCES public.users(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS withdrawal_reason text;

CREATE UNIQUE INDEX IF NOT EXISTS tertiary_lecturer_qualifications_draft
  ON public.tertiary_lecturer_qualifications (tenant_id, draft_id);
CREATE UNIQUE INDEX IF NOT EXISTS tertiary_delivery_providers_draft
  ON public.tertiary_delivery_providers (tenant_id, draft_id);
CREATE UNIQUE INDEX IF NOT EXISTS tertiary_achievement_evidence_draft
  ON public.tertiary_achievement_evidence (tenant_id, draft_id);
CREATE UNIQUE INDEX IF NOT EXISTS tertiary_prerequisite_waivers_draft
  ON public.tertiary_prerequisite_waivers (tenant_id, draft_id);

ALTER TABLE public.tertiary_lecturer_qualifications
  DROP CONSTRAINT IF EXISTS tertiary_lecturer_qualifications_key;
CREATE UNIQUE INDEX IF NOT EXISTS tertiary_lecturer_qualifications_live
  ON public.tertiary_lecturer_qualifications
  (tenant_id, organization_id, staff_id, programme_key, effective_from)
  WHERE withdrawn_at IS NULL;
ALTER TABLE public.tertiary_delivery_providers
  DROP CONSTRAINT IF EXISTS tertiary_delivery_providers_key;
CREATE UNIQUE INDEX IF NOT EXISTS tertiary_delivery_providers_live
  ON public.tertiary_delivery_providers (tenant_id, organization_id, provider_code)
  WHERE revoked_at IS NULL;
ALTER TABLE public.tertiary_prerequisite_waivers
  DROP CONSTRAINT IF EXISTS tertiary_prerequisite_waivers_key;
CREATE UNIQUE INDEX IF NOT EXISTS tertiary_prerequisite_waivers_live
  ON public.tertiary_prerequisite_waivers
  (tenant_id, organization_id, student_id, course_key, rule_version)
  WHERE withdrawn_at IS NULL;

COMMIT;
