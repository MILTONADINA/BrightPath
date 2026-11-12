-- FR-016 / US-87.9 (BP-BLUEPRINT-0572-001): each examination mode specifies
-- its own custody, identity, accessible participation, timing, authorised
-- submission and receipt, and interruption recovery. A profile is versioned
-- per (tenant, mode) with NO default: a mode without a current profile is
-- refused, and no other mode's profile or paper evidence can stand in for it.

CREATE TABLE IF NOT EXISTS public.university_exam_mode_custody_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  exam_mode text NOT NULL,
  profile_version integer NOT NULL,
  custody_ref text NOT NULL,
  identity_ref text NOT NULL,
  accessible_participation_ref text NOT NULL,
  timing_ref text NOT NULL,
  submission_receipt_ref text NOT NULL,
  interruption_recovery_ref text NOT NULL,
  recorded_by text NOT NULL,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT university_exam_mode_custody_profiles_mode_known
    CHECK (exam_mode IN ('written', 'practical', 'oral', 'competency', 'external')),
  CONSTRAINT university_exam_mode_custody_profiles_version_positive
    CHECK (profile_version >= 1),
  CONSTRAINT university_exam_mode_custody_profiles_refs_present
    CHECK (
      char_length(custody_ref) BETWEEN 1 AND 200
      AND char_length(identity_ref) BETWEEN 1 AND 200
      AND char_length(accessible_participation_ref) BETWEEN 1 AND 200
      AND char_length(timing_ref) BETWEEN 1 AND 200
      AND char_length(submission_receipt_ref) BETWEEN 1 AND 200
      AND char_length(interruption_recovery_ref) BETWEEN 1 AND 200
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_mode_custody_profiles_version_key
  ON public.university_exam_mode_custody_profiles (tenant_id, exam_mode, profile_version);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_mode_custody_profiles_intent_key
  ON public.university_exam_mode_custody_profiles (tenant_id, intent_id);

ALTER TABLE public.university_exam_mode_custody_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY university_exam_mode_custody_profiles_deny_direct
  ON public.university_exam_mode_custody_profiles
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
