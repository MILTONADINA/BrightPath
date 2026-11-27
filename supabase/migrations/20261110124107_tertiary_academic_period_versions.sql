-- BP-BLUEPRINT-0504-001 (FR-002 / US-88.2).
-- An effective-dated academic period version per leaf school and period key.
-- Model and timezone are chosen explicitly (no default, no inference from
-- labels or institution type). Prior versions are never overwritten; a new
-- version must take effect strictly after the one before it. Publishing a
-- calendar date never publishes results (result approval is separate).
BEGIN;

CREATE TABLE IF NOT EXISTS public.tertiary_academic_period_versions (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id               uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id         uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  period_key              varchar(64) NOT NULL CHECK (btrim(period_key) <> ''),
  version                 integer NOT NULL CHECK (version >= 1),
  model                   text NOT NULL CHECK (model IN ('semester', 'trimester', 'block', 'other')),
  timezone                text NOT NULL CHECK (btrim(timezone) <> ''),
  start_date              date NOT NULL,
  end_date                date NOT NULL,
  registration_start      date NOT NULL,
  registration_end        date NOT NULL,
  add_drop_end            date NOT NULL,
  mid_break_start         date,
  mid_break_end           date,
  exam_start              date NOT NULL,
  exam_end                date NOT NULL,
  result_publication_date date NOT NULL,
  effective_from          date NOT NULL,
  intent_id               varchar(128) NOT NULL CHECK (btrim(intent_id) <> ''),
  actor_id                uuid NOT NULL,
  created_at              timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_academic_period_versions_break_pair CHECK (
    (mid_break_start IS NULL) = (mid_break_end IS NULL)
  ),
  CONSTRAINT tertiary_academic_period_versions_break_order CHECK (
    mid_break_start IS NULL OR (mid_break_start <= mid_break_end)
  ),
  CONSTRAINT tertiary_academic_period_versions_version_key UNIQUE (tenant_id, organization_id, period_key, version),
  CONSTRAINT tertiary_academic_period_versions_effective_key UNIQUE (tenant_id, organization_id, period_key, effective_from),
  CONSTRAINT tertiary_academic_period_versions_intent_key UNIQUE (tenant_id, intent_id)
);

ALTER TABLE public.tertiary_academic_period_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_academic_period_versions_deny_direct ON public.tertiary_academic_period_versions;
CREATE POLICY tertiary_academic_period_versions_deny_direct ON public.tertiary_academic_period_versions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
