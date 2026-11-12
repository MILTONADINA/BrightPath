-- FR-007 / US-87.4 (BP-BLUEPRINT-0563-001): a tertiary exam slot is scheduled
-- against its exact course offering with an authoritative school-local
-- interval, timezone and calendar version, stored as canonical instants. A
-- slot is a draft until publication revalidates its references; only then is
-- it published. Legacy rows were already visible to clients, so they are
-- backfilled as published with no recorded instants (they cannot be
-- revalidated and keep their legacy shape).

ALTER TABLE public.university_exam_timetable
  ADD COLUMN IF NOT EXISTS school_timezone varchar(100),
  ADD COLUMN IF NOT EXISTS calendar_id varchar(40),
  ADD COLUMN IF NOT EXISTS start_instant timestamptz,
  ADD COLUMN IF NOT EXISTS end_instant timestamptz,
  ADD COLUMN IF NOT EXISTS published_at timestamptz,
  ADD COLUMN IF NOT EXISTS published_by text;

ALTER TABLE public.university_exam_timetable
  DROP CONSTRAINT IF EXISTS university_exam_timetable_instant_order_check;
ALTER TABLE public.university_exam_timetable
  ADD CONSTRAINT university_exam_timetable_instant_order_check
  CHECK (start_instant IS NULL OR end_instant IS NULL OR end_instant > start_instant);

UPDATE public.university_exam_timetable
  SET published_at = created_at
  WHERE published_at IS NULL;
