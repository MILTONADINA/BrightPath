-- Feature 31 record boundaries (US-31.1; FR-001..FR-005, FR-021, FR-037, FR-038).
-- Spec: features/feature-31-record-boundaries.md.
--
-- 1. Intent columns on the academic version tables of
--    20261110121000_academic_version_boundaries.sql so every draft, publish and
--    supersede is idempotent by intent_id: a retry with the same intent and
--    effect digest returns the same version, a different digest is refused.
--    The columns are written once at insert (or while a calendar is a draft) and
--    are covered by bp_academic_version_guard like every other column.
-- 2. A capacity guard on enrolment_memberships: active memberships of one cohort
--    identity (every version of a cohort_key) never exceed the capacity of its
--    published version. The guard takes the same per-cohort advisory lock the
--    backend takes while superseding a cohort, so a seat race and a capacity
--    change resolve to one outcome (BP-BLUEPRINT-0050-R01..R03).
--
-- Additive only. The tables altered in 1 and 2 already have RLS enabled with
-- deny-direct policies; the one new table in 3 enables RLS with a static
-- deny-direct policy below.
BEGIN;

ALTER TABLE public.academic_calendar_versions
  ADD COLUMN IF NOT EXISTS intent_id uuid,
  ADD COLUMN IF NOT EXISTS intent_digest text
    CHECK (intent_digest IS NULL OR intent_digest ~ '^[0-9a-f]{64}$'),
  ADD COLUMN IF NOT EXISTS publish_intent_id uuid;

CREATE UNIQUE INDEX IF NOT EXISTS uq_academic_calendar_versions_intent
  ON public.academic_calendar_versions (tenant_id, organization_id, intent_id)
  WHERE intent_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_academic_calendar_versions_publish_intent
  ON public.academic_calendar_versions (tenant_id, organization_id, publish_intent_id)
  WHERE publish_intent_id IS NOT NULL;

ALTER TABLE public.academic_cohort_versions
  ADD COLUMN IF NOT EXISTS intent_id uuid,
  ADD COLUMN IF NOT EXISTS intent_digest text
    CHECK (intent_digest IS NULL OR intent_digest ~ '^[0-9a-f]{64}$');

CREATE UNIQUE INDEX IF NOT EXISTS uq_academic_cohort_versions_intent
  ON public.academic_cohort_versions (tenant_id, organization_id, intent_id)
  WHERE intent_id IS NOT NULL;

ALTER TABLE public.academic_assignment_versions
  ADD COLUMN IF NOT EXISTS intent_id uuid,
  ADD COLUMN IF NOT EXISTS intent_digest text
    CHECK (intent_digest IS NULL OR intent_digest ~ '^[0-9a-f]{64}$');

CREATE UNIQUE INDEX IF NOT EXISTS uq_academic_assignment_versions_intent
  ON public.academic_assignment_versions (tenant_id, organization_id, intent_id)
  WHERE intent_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.enrolment_membership_capacity_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_cohort_key uuid;
  v_capacity   integer;
  v_active     integer;
BEGIN
  IF NEW.status IS DISTINCT FROM 'active' THEN
    RETURN NEW;
  END IF;
  SELECT cohort_key INTO v_cohort_key
    FROM public.academic_cohort_versions
   WHERE id = NEW.cohort_version_id
     AND tenant_id = NEW.tenant_id
     AND organization_id = NEW.organization_id;
  IF v_cohort_key IS NULL THEN
    RAISE EXCEPTION 'academic.cohort_not_found' USING ERRCODE = 'foreign_key_violation';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext(
    'academic_cohort:' || NEW.tenant_id::text || ':' || v_cohort_key::text
  ));
  SELECT capacity INTO v_capacity
    FROM public.academic_cohort_versions
   WHERE tenant_id = NEW.tenant_id
     AND organization_id = NEW.organization_id
     AND cohort_key = v_cohort_key
     AND status = 'published';
  IF v_capacity IS NULL THEN
    RAISE EXCEPTION 'academic.cohort_not_current' USING ERRCODE = 'check_violation';
  END IF;
  SELECT count(*) INTO v_active
    FROM public.enrolment_memberships m
    JOIN public.academic_cohort_versions c
      ON c.id = m.cohort_version_id
     AND c.tenant_id = m.tenant_id
     AND c.organization_id = m.organization_id
   WHERE m.tenant_id = NEW.tenant_id
     AND m.organization_id = NEW.organization_id
     AND c.cohort_key = v_cohort_key
     AND m.status = 'active';
  IF v_active >= v_capacity THEN
    RAISE EXCEPTION 'academic.cohort_capacity_full' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enrolment_memberships_capacity_guard ON public.enrolment_memberships;
CREATE TRIGGER enrolment_memberships_capacity_guard
  BEFORE INSERT ON public.enrolment_memberships
  FOR EACH ROW EXECUTE FUNCTION public.enrolment_membership_capacity_guard();

-- 3. Room/resource definitions (BP-ACADEMIC-RESOURCE-VERSION-001, FR-037, FR-038):
--    one stable identity per resource in one school leaf, appended versions with
--    effective date, capacity, availability, accessibility and declared safety
--    assertions. A definition reserves nothing, grants nothing and certifies no
--    safety; published versions are immutable (bp_academic_version_guard).
CREATE TABLE IF NOT EXISTS public.academic_resource_versions (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id      uuid NOT NULL,
  resource_key         uuid NOT NULL,
  version_no           integer NOT NULL CHECK (version_no >= 1),
  name                 varchar(120) NOT NULL CHECK (btrim(name) <> ''),
  resource_kind        text NOT NULL CHECK (resource_kind ~ '^[a-z0-9_]{1,40}$'),
  capacity             integer NOT NULL CHECK (capacity BETWEEN 1 AND 10000),
  effective_from       date NOT NULL,
  availability         jsonb NOT NULL CHECK (jsonb_typeof(availability) = 'array'),
  accessibility        text[] NOT NULL DEFAULT '{}',
  safety_assertions    jsonb NOT NULL CHECK (jsonb_typeof(safety_assertions) = 'array'),
  evidence_provenance  varchar(500) NOT NULL CHECK (btrim(evidence_provenance) <> ''),
  status               text NOT NULL CHECK (status IN ('published', 'superseded')),
  published_by         uuid NOT NULL,
  published_at         timestamptz NOT NULL DEFAULT now(),
  intent_id            uuid NOT NULL,
  intent_digest        text NOT NULL CHECK (intent_digest ~ '^[0-9a-f]{64}$'),
  CONSTRAINT academic_resource_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT academic_resource_versions_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT academic_resource_version_no_key
    UNIQUE (tenant_id, organization_id, resource_key, version_no),
  CONSTRAINT academic_resource_versions_intent_key
    UNIQUE (tenant_id, organization_id, intent_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_academic_resource_one_published
  ON public.academic_resource_versions (tenant_id, organization_id, resource_key)
  WHERE status = 'published';

ALTER TABLE public.academic_resource_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS academic_resource_versions_deny_direct ON public.academic_resource_versions;
CREATE POLICY academic_resource_versions_deny_direct ON public.academic_resource_versions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.academic_resource_versions FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.academic_resource_version_insert_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.status <> 'published' THEN
    RAISE EXCEPTION 'academic.resource_status_invalid' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS academic_resource_versions_insert_guard ON public.academic_resource_versions;
CREATE TRIGGER academic_resource_versions_insert_guard
  BEFORE INSERT ON public.academic_resource_versions
  FOR EACH ROW EXECUTE FUNCTION public.academic_resource_version_insert_guard();

DROP TRIGGER IF EXISTS academic_resource_versions_guard ON public.academic_resource_versions;
CREATE TRIGGER academic_resource_versions_guard
  BEFORE UPDATE OR DELETE ON public.academic_resource_versions
  FOR EACH ROW EXECUTE FUNCTION public.bp_academic_version_guard();

DROP TRIGGER IF EXISTS academic_resource_versions_no_truncate ON public.academic_resource_versions;
CREATE TRIGGER academic_resource_versions_no_truncate
  BEFORE TRUNCATE ON public.academic_resource_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_academic_version_guard();

COMMIT;
