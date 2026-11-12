-- FR-006 / US-87.3 (BP-BLUEPRINT-0562-001): exam-attempt identity and history.
-- The first attempt of a registration is the registration row itself (attempt
-- 1). Later attempts (supplementary, retake, deferred) are append-only rows
-- numbered per registration, keyed by tenant + registration + attempt number
-- and deduplicated by an intent key, so a repeated request after a lost
-- response yields the original attempt and never a second one.

CREATE TABLE IF NOT EXISTS public.university_exam_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  registration_id uuid NOT NULL,
  attempt_no integer NOT NULL,
  attempt_kind text NOT NULL,
  reason text NOT NULL,
  actor_user_id text NOT NULL,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT university_exam_attempts_registration_fk
    FOREIGN KEY (registration_id, tenant_id)
    REFERENCES public.university_exam_registrations (id, tenant_id),
  -- Attempt 1 is the registration itself; history rows start at 2.
  CONSTRAINT university_exam_attempts_number_min CHECK (attempt_no >= 2),
  CONSTRAINT university_exam_attempts_kind_known
    CHECK (attempt_kind IN ('supplementary', 'retake', 'deferred')),
  CONSTRAINT university_exam_attempts_reason_bounded
    CHECK (char_length(reason) BETWEEN 1 AND 500)
);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_attempts_number_key
  ON public.university_exam_attempts (tenant_id, registration_id, attempt_no);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_attempts_intent_key
  ON public.university_exam_attempts (tenant_id, intent_id);

ALTER TABLE public.university_exam_attempts ENABLE ROW LEVEL SECURITY;
