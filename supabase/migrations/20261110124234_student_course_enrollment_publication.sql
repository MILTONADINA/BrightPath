-- FR-007 / US-90.3 publication state for course results. A GPA projection may only
-- count a course result that has been published. Existing rows start unpublished, so
-- they are excluded from projections until staff publish them through the scoped route.
-- The table already has RLS enabled; this migration only adds nullable columns.
BEGIN;

ALTER TABLE public.student_course_enrollments
  ADD COLUMN IF NOT EXISTS published_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS published_by uuid NULL,
  ADD COLUMN IF NOT EXISTS publish_intent_id uuid NULL;

CREATE INDEX IF NOT EXISTS idx_student_course_enrollments_tenant_published
  ON public.student_course_enrollments (tenant_id, student_id)
  WHERE published_at IS NOT NULL;

COMMIT;
