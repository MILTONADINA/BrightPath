-- Add unique constraint on submission_rubric_scores(submission_id, criteria_id)
-- Matches @@unique([submission_id, criteria_id]) in Prisma schema
CREATE UNIQUE INDEX IF NOT EXISTS idx_submission_rubric_scores_submission_criteria_unique
  ON public.submission_rubric_scores(submission_id, criteria_id);
