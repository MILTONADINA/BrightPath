-- W011: one score per submission criterion. Collapse historical duplicates
-- deterministically before installing the identity used by the atomic upsert.
WITH ranked AS (
  SELECT id,
         ROW_NUMBER() OVER (
           PARTITION BY submission_id, criteria_id
           ORDER BY updated_at DESC NULLS LAST,
                    created_at DESC NULLS LAST,
                    id DESC
         ) AS duplicate_rank
  FROM public.submission_rubric_scores
)
DELETE FROM public.submission_rubric_scores score
USING ranked
WHERE score.id = ranked.id
  AND ranked.duplicate_rank > 1;

CREATE UNIQUE INDEX IF NOT EXISTS uq_submission_rubric_scores_submission_criteria
  ON public.submission_rubric_scores (submission_id, criteria_id);
