-- SCALE-4 (INV-SCALE-003, matrix n107/n108): a job that exhausts max_attempts
-- was recorded as plain status 'failed', indistinguishable from a permanent
-- (non-retryable) failure, and nothing listed it for an operator. This adds a
-- dead-letter state: `dead_lettered_at` is stamped exactly when the retry
-- budget is exhausted (drain, lease reaper, effect reconciler) and the queue
-- status read lists those rows, bounded and capability-scoped. status stays
-- 'failed' so every existing reader, purge rule and constraint is unchanged.
-- Additive only: no earlier migration is edited, no existing row changes.
BEGIN;

ALTER TABLE public.job_queue
  ADD COLUMN IF NOT EXISTS dead_lettered_at timestamptz,
  ADD COLUMN IF NOT EXISTS dead_letter_reason varchar(64);

ALTER TABLE public.job_queue DROP CONSTRAINT IF EXISTS job_queue_dead_letter_shape;
ALTER TABLE public.job_queue ADD CONSTRAINT job_queue_dead_letter_shape CHECK (
  (dead_lettered_at IS NULL AND dead_letter_reason IS NULL)
  OR (dead_lettered_at IS NOT NULL AND status = 'failed'
      AND dead_letter_reason IN ('MAX_ATTEMPTS_EXHAUSTED', 'EFFECT_NOT_APPLIED_EXHAUSTED'))
);

-- Operator listing: newest dead letters per tenant, keyset by id.
CREATE INDEX IF NOT EXISTS idx_job_queue_dead_letter
  ON public.job_queue (tenant_id, dead_lettered_at DESC, id)
  WHERE dead_lettered_at IS NOT NULL;

COMMIT;
