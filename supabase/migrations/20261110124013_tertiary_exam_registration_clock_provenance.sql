-- FR-005 / US-87.3 (BP-BLUEPRINT-0561-001): tertiary exam registrations carry
-- the exam-period version they were made against and the authoritative clock
-- provenance (instant, school-local wall time, timezone, calendar, clock source).
-- Legacy rows predate provenance and keep NULLs; the NOT VALID check binds only
-- rows written from now on.

ALTER TABLE public.university_exam_periods
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

ALTER TABLE public.university_exam_periods
  DROP CONSTRAINT IF EXISTS university_exam_periods_version_positive;
ALTER TABLE public.university_exam_periods
  ADD CONSTRAINT university_exam_periods_version_positive CHECK (version >= 1);

ALTER TABLE public.university_exam_registrations
  ADD COLUMN IF NOT EXISTS period_version integer,
  ADD COLUMN IF NOT EXISTS registered_instant timestamptz,
  ADD COLUMN IF NOT EXISTS registered_local_time timestamp(6),
  ADD COLUMN IF NOT EXISTS clock_timezone varchar(100),
  ADD COLUMN IF NOT EXISTS calendar_id varchar(40),
  ADD COLUMN IF NOT EXISTS clock_source varchar(40);

ALTER TABLE public.university_exam_registrations
  DROP CONSTRAINT IF EXISTS university_exam_registrations_clock_provenance;
ALTER TABLE public.university_exam_registrations
  ADD CONSTRAINT university_exam_registrations_clock_provenance
  CHECK (
    registered_instant IS NULL
    OR (
      period_version IS NOT NULL
      AND period_version >= 1
      AND registered_local_time IS NOT NULL
      AND clock_timezone IS NOT NULL
      AND calendar_id IS NOT NULL
      AND clock_source IS NOT NULL
    )
  ) NOT VALID;
