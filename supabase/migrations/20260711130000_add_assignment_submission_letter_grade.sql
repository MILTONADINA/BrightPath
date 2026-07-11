-- Add the teacher's letter-grade label to assignment_submissions.
--
-- Problem: GradeSubmissionDto accepts `grade` (a letter/grade label) and the
-- teacher grading UI (SubmissionGradingDialog) exposes a live "Grade (optional)"
-- Select, but assignment_submissions had NO column for it — grade() persisted
-- only the numeric score, so the letter grade was silently dropped and
-- SubmissionsTable's `(${submission.grade})` render was always blank (sweep-10).
--
-- Fix: add the nullable column so grade() can persist it and listForAssignment
-- can surface it. Additive + nullable — no backfill needed.
ALTER TABLE "public"."assignment_submissions"
  ADD COLUMN IF NOT EXISTS "letter_grade" VARCHAR(20);
