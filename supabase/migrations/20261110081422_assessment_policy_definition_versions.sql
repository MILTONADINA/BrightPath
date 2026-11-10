-- BPA-ACADEMIC-STRUCTURE (feature 02): FR-001, FR-002, FR-004, FR-005, FR-006, FR-007.
-- US-02.1 / US-02.2 persistence. Spec: features/feature-02-academic-structure.md.
--
-- 1. Expand: school leaf organization_id on the legacy assessments table, backfilled
--    only where the class (the only school link the row has) is unambiguous. Rows
--    that cannot be resolved stay NULL and are not visible to the new scope reads.
-- 2. Immutable, effective-dated grading policy versions (one current version per school).
-- 3. Assessment definition identity (collision key) and immutable definition versions.
-- Grades already issued keep the version they were made under; nothing is republished.
BEGIN;

-- ------------------------------------------------------------- 1. leaf scope
ALTER TABLE public.assessments ADD COLUMN IF NOT EXISTS organization_id uuid;

UPDATE public.assessments a
   SET organization_id = c.organization_id
  FROM public.classes c
 WHERE a.organization_id IS NULL
   AND c.id = a.class_section_id
   AND c.tenant_id = a.tenant_id
   AND c.organization_id IS NOT NULL;

ALTER TABLE public.assessments DROP CONSTRAINT IF EXISTS assessments_organization_tenant_fk;
ALTER TABLE public.assessments ADD CONSTRAINT assessments_organization_tenant_fk
  FOREIGN KEY (organization_id, tenant_id)
  REFERENCES public.organizations (id, tenant_id);

-- Legacy grading_systems rows are tenant-level (no school); they are NOT backfilled.
-- A NULL organization_id is never read as a wildcard by the new scope helpers.
ALTER TABLE public.grading_systems ADD COLUMN IF NOT EXISTS organization_id uuid;

ALTER TABLE public.grading_systems DROP CONSTRAINT IF EXISTS grading_systems_organization_tenant_fk;
ALTER TABLE public.grading_systems ADD CONSTRAINT grading_systems_organization_tenant_fk
  FOREIGN KEY (organization_id, tenant_id)
  REFERENCES public.organizations (id, tenant_id);

-- Same-scope composite keys for the academic parents of the new tables.
CREATE UNIQUE INDEX IF NOT EXISTS terms_id_tenant_key ON public.terms (id, tenant_id);
CREATE UNIQUE INDEX IF NOT EXISTS subjects_id_tenant_key ON public.subjects (id, tenant_id);
CREATE UNIQUE INDEX IF NOT EXISTS classes_id_tenant_key ON public.classes (id, tenant_id);

-- ------------------------------------------------- 2. policy versions (FR-001)
CREATE TABLE IF NOT EXISTS public.assessment_policy_versions (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id        uuid NOT NULL,
  version                integer NOT NULL CHECK (version >= 1),
  effective_from         date NOT NULL,
  effective_to           date,
  -- Closed catalogue of named rounding policies (O-02-1). Extend only by migration.
  rounding_policy        text NOT NULL CHECK (rounding_policy IN ('HALF_UP_2DP')),
  -- Required total of component weights, in percentage points, set by the school's policy.
  required_total         numeric(7,4) NOT NULL CHECK (required_total > 0 AND required_total <= 100),
  weights                jsonb NOT NULL CHECK (
    jsonb_typeof(weights) = 'array' AND jsonb_array_length(weights) BETWEEN 1 AND 50
  ),
  -- Explicit treatment of absent/exempt/accommodated/not-assessed work (no default).
  status_semantics       jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(status_semantics) = 'object'),
  -- Letter/descriptor mapping is versioned profile data referenced by key (O-02-2); no default.
  descriptor_profile_key text CHECK (descriptor_profile_key IS NULL OR btrim(descriptor_profile_key) <> ''),
  created_by             uuid NOT NULL,
  created_at             timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT assessment_policy_effective_range CHECK (
    effective_to IS NULL OR effective_to > effective_from
  ),
  CONSTRAINT assessment_policy_versions_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE CASCADE,
  CONSTRAINT assessment_policy_versions_id_org_key UNIQUE (id, organization_id),
  CONSTRAINT assessment_policy_versions_org_version_key UNIQUE (organization_id, version)
);

-- At most one current (open-ended) version per school.
CREATE UNIQUE INDEX IF NOT EXISTS uq_assessment_policy_one_current
  ON public.assessment_policy_versions (organization_id) WHERE effective_to IS NULL;

CREATE INDEX IF NOT EXISTS idx_assessment_policy_versions_org
  ON public.assessment_policy_versions (tenant_id, organization_id, effective_from DESC);

-- Insert guard: effective ranges of one school never overlap ([from, to) half-open, gap-free
-- supersession sets the prior to = new from), and the weights are exact decimals whose sum
-- equals the required total (no silent normalisation).
CREATE OR REPLACE FUNCTION public.assessment_policy_versions_insert_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  weight_sum numeric;
  bad_weights integer;
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.assessment_policy_versions p
     WHERE p.organization_id = NEW.organization_id
       AND daterange(p.effective_from, p.effective_to, '[)')
           && daterange(NEW.effective_from, NEW.effective_to, '[)')
  ) THEN
    RAISE EXCEPTION 'assessment policy effective ranges overlap'
      USING ERRCODE = 'exclusion_violation';
  END IF;

  -- CASE evaluates lazily, so a non-numeric weight is counted, never cast.
  SELECT count(*) FILTER (
           WHERE NOT (
             CASE WHEN w->>'weight' ~ '^[0-9]+(\.[0-9]{1,4})?$'
                  THEN (w->>'weight')::numeric BETWEEN 0.0001 AND 100
                  ELSE false
             END
           )
         )
    INTO bad_weights
    FROM jsonb_array_elements(NEW.weights) AS w;

  SELECT sum((w->>'weight')::numeric)
    INTO weight_sum
    FROM jsonb_array_elements(NEW.weights) AS w;

  IF bad_weights > 0 THEN
    RAISE EXCEPTION 'assessment policy weight is not an exact decimal in (0, 100]'
      USING ERRCODE = 'check_violation';
  END IF;
  IF weight_sum IS DISTINCT FROM NEW.required_total THEN
    RAISE EXCEPTION 'assessment policy weights do not sum to the required total'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS assessment_policy_versions_insert_guard ON public.assessment_policy_versions;
CREATE TRIGGER assessment_policy_versions_insert_guard
  BEFORE INSERT ON public.assessment_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.assessment_policy_versions_insert_guard();

-- Immutable: the only change allowed is closing an open version (supersession).
CREATE OR REPLACE FUNCTION public.assessment_policy_versions_update_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.effective_to IS NOT NULL
     OR NEW.effective_to IS NULL
     OR NEW.effective_to <= OLD.effective_from
     OR NEW.id IS DISTINCT FROM OLD.id
     OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
     OR NEW.organization_id IS DISTINCT FROM OLD.organization_id
     OR NEW.version IS DISTINCT FROM OLD.version
     OR NEW.effective_from IS DISTINCT FROM OLD.effective_from
     OR NEW.rounding_policy IS DISTINCT FROM OLD.rounding_policy
     OR NEW.required_total IS DISTINCT FROM OLD.required_total
     OR NEW.weights IS DISTINCT FROM OLD.weights
     OR NEW.status_semantics IS DISTINCT FROM OLD.status_semantics
     OR NEW.descriptor_profile_key IS DISTINCT FROM OLD.descriptor_profile_key
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.created_at IS DISTINCT FROM OLD.created_at
  THEN
    RAISE EXCEPTION 'assessment policy versions are immutable; supersede with a new version'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS assessment_policy_versions_update_guard ON public.assessment_policy_versions;
CREATE TRIGGER assessment_policy_versions_update_guard
  BEFORE UPDATE ON public.assessment_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.assessment_policy_versions_update_guard();

CREATE OR REPLACE FUNCTION public.reject_academic_version_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'academic structure versions are append-only'
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS assessment_policy_versions_no_delete ON public.assessment_policy_versions;
CREATE TRIGGER assessment_policy_versions_no_delete
  BEFORE DELETE ON public.assessment_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.reject_academic_version_mutation();

ALTER TABLE public.assessment_policy_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS assessment_policy_versions_deny_direct ON public.assessment_policy_versions;
CREATE POLICY assessment_policy_versions_deny_direct ON public.assessment_policy_versions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- Backend (service_role) inserts versions and closes the open one; nothing else.
REVOKE ALL ON public.assessment_policy_versions FROM anon, authenticated;
REVOKE ALL ON public.assessment_policy_versions FROM service_role;
GRANT SELECT, INSERT ON public.assessment_policy_versions TO service_role;
GRANT UPDATE (effective_to) ON public.assessment_policy_versions TO service_role;

-- ------------------------------------------- 3. definitions (FR-002, FR-005)
CREATE TABLE IF NOT EXISTS public.assessment_definitions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  period_id       uuid NOT NULL,
  subject_id      uuid NOT NULL,
  cohort_id       uuid NOT NULL,
  component_key   text NOT NULL CHECK (btrim(component_key) <> '' AND char_length(component_key) <= 100),
  created_by      uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT assessment_definitions_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE CASCADE,
  CONSTRAINT assessment_definitions_period_fk FOREIGN KEY (period_id, tenant_id)
    REFERENCES public.terms (id, tenant_id) ON DELETE CASCADE,
  CONSTRAINT assessment_definitions_subject_fk FOREIGN KEY (subject_id, tenant_id)
    REFERENCES public.subjects (id, tenant_id) ON DELETE CASCADE,
  CONSTRAINT assessment_definitions_cohort_fk FOREIGN KEY (cohort_id, tenant_id)
    REFERENCES public.classes (id, tenant_id) ON DELETE CASCADE,
  CONSTRAINT assessment_definitions_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT assessment_definitions_id_org_key UNIQUE (id, organization_id),
  -- Collision key: one definition per school, period, subject, cohort and component.
  CONSTRAINT assessment_definitions_collision_key UNIQUE (organization_id, period_id, subject_id, cohort_id, component_key)
);

CREATE INDEX IF NOT EXISTS idx_assessment_definitions_org_period
  ON public.assessment_definitions (organization_id, period_id, subject_id, cohort_id);

CREATE TABLE IF NOT EXISTS public.assessment_definition_versions (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL,
  definition_id      uuid NOT NULL,
  version            integer NOT NULL CHECK (version >= 1),
  supersedes_version integer,
  policy_version_id  uuid NOT NULL,
  -- Exact decimals: a positive maximum, a weight in percentage points (0, 100].
  max_score          numeric(12,4) NOT NULL CHECK (max_score > 0),
  unit               text NOT NULL CHECK (btrim(unit) <> '' AND char_length(unit) <= 50),
  weight             numeric(7,4) NOT NULL CHECK (weight > 0 AND weight <= 100),
  assessment_date    date NOT NULL,
  created_by         uuid NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT assessment_definition_versions_supersedes_chk CHECK (
    (version = 1 AND supersedes_version IS NULL)
    OR (version > 1 AND supersedes_version = version - 1)
  ),
  CONSTRAINT assessment_definition_versions_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE CASCADE,
  CONSTRAINT assessment_definition_versions_definition_fk FOREIGN KEY (definition_id, organization_id)
    REFERENCES public.assessment_definitions (id, organization_id) ON DELETE RESTRICT,
  -- The bound policy version must belong to the same school (cross-school reuse refused).
  CONSTRAINT assessment_definition_versions_policy_fk FOREIGN KEY (policy_version_id, organization_id)
    REFERENCES public.assessment_policy_versions (id, organization_id) ON DELETE RESTRICT,
  -- A definition has exactly one row per version: concurrent supersession yields one winner.
  CONSTRAINT assessment_definition_versions_definition_version_key UNIQUE (definition_id, version)
);

CREATE INDEX IF NOT EXISTS idx_assessment_definition_versions_policy
  ON public.assessment_definition_versions (policy_version_id);

DROP TRIGGER IF EXISTS assessment_definition_versions_no_update ON public.assessment_definition_versions;
CREATE TRIGGER assessment_definition_versions_no_update
  BEFORE UPDATE OR DELETE ON public.assessment_definition_versions
  FOR EACH ROW EXECUTE FUNCTION public.reject_academic_version_mutation();

-- A new version must succeed the one before it: no skipped version numbers.
CREATE OR REPLACE FUNCTION public.assessment_definition_versions_chain_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.version > 1 AND NOT EXISTS (
    SELECT 1 FROM public.assessment_definition_versions v
     WHERE v.definition_id = NEW.definition_id
       AND v.version = NEW.version - 1
  ) THEN
    RAISE EXCEPTION 'assessment definition version must supersede its predecessor'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS assessment_definition_versions_chain_guard ON public.assessment_definition_versions;
CREATE TRIGGER assessment_definition_versions_chain_guard
  BEFORE INSERT ON public.assessment_definition_versions
  FOR EACH ROW EXECUTE FUNCTION public.assessment_definition_versions_chain_guard();

DROP TRIGGER IF EXISTS assessment_definitions_no_update ON public.assessment_definitions;
CREATE TRIGGER assessment_definitions_no_update
  BEFORE UPDATE OR DELETE ON public.assessment_definitions
  FOR EACH ROW EXECUTE FUNCTION public.reject_academic_version_mutation();

ALTER TABLE public.assessment_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_definition_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS assessment_definitions_deny_direct ON public.assessment_definitions;
CREATE POLICY assessment_definitions_deny_direct ON public.assessment_definitions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS assessment_definition_versions_deny_direct ON public.assessment_definition_versions;
CREATE POLICY assessment_definition_versions_deny_direct ON public.assessment_definition_versions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.assessment_definitions FROM anon, authenticated, service_role;
REVOKE ALL ON public.assessment_definition_versions FROM anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.assessment_definitions TO service_role;
GRANT SELECT, INSERT ON public.assessment_definition_versions TO service_role;

COMMIT;
