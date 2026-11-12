-- FR-021 / US-87.12 (BP-BLUEPRINT-0577-001): which exam views may be cached,
-- and for how long, is a profile decision. The staleness and exposure windows
-- are values not yet decided, so they are versioned records with NO default: a
-- view with no enabled policy is connected-only. Exposure must not be shorter
-- than staleness.

CREATE TABLE IF NOT EXISTS public.university_exam_view_cache_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  view_key text NOT NULL,
  policy_version integer NOT NULL,
  cache_enabled boolean NOT NULL,
  max_stale_seconds integer NOT NULL,
  max_exposure_seconds integer NOT NULL,
  recorded_by text NOT NULL,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT university_exam_view_cache_policies_view_known
    CHECK (view_key IN ('exam_periods', 'exam_timetable')),
  CONSTRAINT university_exam_view_cache_policies_version_positive
    CHECK (policy_version >= 1),
  CONSTRAINT university_exam_view_cache_policies_stale_bounded
    CHECK (max_stale_seconds BETWEEN 60 AND 86400),
  CONSTRAINT university_exam_view_cache_policies_exposure_bounded
    CHECK (max_exposure_seconds BETWEEN 60 AND 604800
      AND max_exposure_seconds >= max_stale_seconds)
);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_view_cache_policies_version_key
  ON public.university_exam_view_cache_policies (tenant_id, view_key, policy_version);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_view_cache_policies_intent_key
  ON public.university_exam_view_cache_policies (tenant_id, intent_id);

ALTER TABLE public.university_exam_view_cache_policies ENABLE ROW LEVEL SECURITY;
