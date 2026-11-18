-- FR-003 / US-87.2 (BP-BLUEPRINT-0560-001): exam periods are versioned
-- aggregates. A period starts as a non-active draft and becomes registrable
-- only through an explicit publication; registration windows are stored as
-- absolute half-open instants with the boundary policy named on the row.
-- Supersession keeps the lineage in period_key so a prior published window
-- stays intact as a superseded version. Legacy 'planned' rows are non-active.

ALTER TABLE public.university_exam_periods
  ADD COLUMN IF NOT EXISTS period_key uuid NOT NULL DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS window_opens_at timestamptz,
  ADD COLUMN IF NOT EXISTS window_closes_at timestamptz,
  ADD COLUMN IF NOT EXISTS window_start_inclusive boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS window_end_inclusive boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS published_at timestamptz,
  ADD COLUMN IF NOT EXISTS superseded_at timestamptz;

ALTER TABLE public.university_exam_periods
  DROP CONSTRAINT IF EXISTS university_exam_periods_window_ordered;
ALTER TABLE public.university_exam_periods
  ADD CONSTRAINT university_exam_periods_window_ordered
  CHECK (
    window_opens_at IS NULL
    OR window_closes_at IS NULL
    OR window_opens_at < window_closes_at
  );

ALTER TABLE public.university_exam_periods
  ALTER COLUMN status SET DEFAULT 'draft';

ALTER TABLE public.university_exam_periods
  DROP CONSTRAINT IF EXISTS university_exam_periods_status_known;
ALTER TABLE public.university_exam_periods
  ADD CONSTRAINT university_exam_periods_status_known
  CHECK (status IN ('draft', 'published', 'cancelled', 'superseded', 'planned'))
  NOT VALID;

-- Publication requires a complete window; a published row always has one and
-- a published-at instant. Legacy rows are not revalidated (NOT VALID).
ALTER TABLE public.university_exam_periods
  DROP CONSTRAINT IF EXISTS university_exam_periods_published_window;
ALTER TABLE public.university_exam_periods
  ADD CONSTRAINT university_exam_periods_published_window
  CHECK (
    status <> 'published'
    OR (
      window_opens_at IS NOT NULL
      AND window_closes_at IS NOT NULL
      AND published_at IS NOT NULL
    )
  )
  NOT VALID;

-- At most one published version per lineage at a time.
CREATE UNIQUE INDEX IF NOT EXISTS university_exam_periods_one_published_key
  ON public.university_exam_periods (tenant_id, period_key)
  WHERE status = 'published';
