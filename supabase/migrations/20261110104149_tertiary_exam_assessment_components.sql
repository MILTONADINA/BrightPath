-- FR-008 / US-87.4 (BP-BLUEPRINT-0564-001): assessment components have a
-- stable identity under their course offering and period. Two legitimate
-- components for one course and period both publish; a replay of the same
-- component is deduplicated. Timetable rows written without a component keep
-- the legacy one-row-per-offering-and-period guard (R122), so existing rows
-- and clients are unchanged.

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_periods_id_tenant_key
  ON public.university_exam_periods (id, tenant_id);

CREATE TABLE IF NOT EXISTS public.university_exam_components (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  exam_period_id uuid NOT NULL,
  course_offering_id uuid NOT NULL,
  component_key text NOT NULL,
  name text NOT NULL,
  version integer NOT NULL DEFAULT 1,
  recorded_by text NOT NULL,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT university_exam_components_period_fk
    FOREIGN KEY (exam_period_id, tenant_id)
    REFERENCES public.university_exam_periods (id, tenant_id),
  CONSTRAINT university_exam_components_key_shape
    CHECK (component_key ~ '^[a-z0-9][a-z0-9_-]{0,62}$'),
  CONSTRAINT university_exam_components_name_bounded
    CHECK (char_length(name) BETWEEN 1 AND 200),
  CONSTRAINT university_exam_components_version_positive CHECK (version >= 1)
);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_components_identity_key
  ON public.university_exam_components
    (tenant_id, exam_period_id, course_offering_id, component_key);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_components_id_tenant_key
  ON public.university_exam_components (id, tenant_id);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_components_intent_key
  ON public.university_exam_components (tenant_id, intent_id);

ALTER TABLE public.university_exam_components ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.university_exam_timetable
  ADD COLUMN IF NOT EXISTS component_id uuid;

ALTER TABLE public.university_exam_timetable
  DROP CONSTRAINT IF EXISTS university_exam_timetable_component_fk;
ALTER TABLE public.university_exam_timetable
  ADD CONSTRAINT university_exam_timetable_component_fk
  FOREIGN KEY (component_id, tenant_id)
  REFERENCES public.university_exam_components (id, tenant_id);

-- Replace the period+offering natural key with two keys: legacy rows (no
-- component) keep the R122 guard; component rows are keyed per component.
DROP INDEX IF EXISTS public.university_exam_timetable_period_course_key;

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_timetable_legacy_period_course_key
  ON public.university_exam_timetable (tenant_id, exam_period_id, course_offering_id)
  WHERE exam_period_id IS NOT NULL
    AND course_offering_id IS NOT NULL
    AND component_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_timetable_component_key
  ON public.university_exam_timetable (tenant_id, exam_period_id, course_offering_id, component_id)
  WHERE exam_period_id IS NOT NULL
    AND course_offering_id IS NOT NULL
    AND component_id IS NOT NULL;
