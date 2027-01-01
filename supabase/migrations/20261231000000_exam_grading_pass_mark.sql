-- J072: the institution's own pass mark on its grading policy version. Nullable
-- and with no default: without one, no published result counts as passed.
-- Revert: ALTER TABLE public.university_exam_grading_policies DROP COLUMN pass_mark;
--         (configured pass marks are lost; export them first).
ALTER TABLE public.university_exam_grading_policies
  ADD COLUMN IF NOT EXISTS pass_mark numeric(5,2)
  CONSTRAINT university_exam_grading_policies_pass_mark_range
  CHECK (pass_mark >= 0 AND pass_mark <= 100);

-- The mark behind a published course grade, and the enrolment it graded, so a
-- transcript can place it in its semester. Null on evidence from other sources.
ALTER TABLE public.tertiary_achievement_evidence
  ADD COLUMN IF NOT EXISTS mark numeric(5,2),
  ADD COLUMN IF NOT EXISTS enrolment_id uuid
  REFERENCES public.tertiary_course_enrolments(id) ON DELETE RESTRICT;
CREATE INDEX IF NOT EXISTS idx_tertiary_achievement_evidence_enrolment
  ON public.tertiary_achievement_evidence(enrolment_id);
