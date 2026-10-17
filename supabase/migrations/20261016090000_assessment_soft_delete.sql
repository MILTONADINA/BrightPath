ALTER TABLE public.assessments
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz(6);

CREATE INDEX IF NOT EXISTS idx_assessments_deleted_at
  ON public.assessments (deleted_at);
