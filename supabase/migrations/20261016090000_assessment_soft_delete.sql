-- Recovery (forward-only): once tombstones exist, preserve this column and
-- restore a deleted assessment by clearing its tombstone:
-- UPDATE public.assessments SET deleted_at = NULL WHERE id = '<assessment-id>';
-- Do not drop the column after tombstones exist; doing so makes deleted rows live.
ALTER TABLE public.assessments
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz(6);

CREATE INDEX IF NOT EXISTS idx_assessments_deleted_at
  ON public.assessments (deleted_at);
