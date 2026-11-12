-- Feature 62 (institution model) round migration: one file for this integration round.
-- Sections were authored by four parallel groups and are applied in one transaction.
-- Static per-table RLS + RESTRICTIVE deny-direct policies; no DO or EXECUTE loops.

BEGIN;

-- =====================================================================
-- Section: g1 FR-003/004/005/021 taxonomy + policy versions
-- =====================================================================
-- BPB-INSTITUTION-MODEL (feature 62) FR-003, FR-004, FR-005: versioned taxonomy
-- and per-institution policy on the ADR-006 school leaf.
--
-- Expand-only. Both tables are tenant- AND leaf-scoped (tenant_id plus the leaf
-- organization_id) with a composite same-scope foreign key, and the leaf must
-- be an organizations row of type 'school'. Rows are immutable: a change is a
-- new version. A taxonomy version is classification data only; no authorization
-- decision reads it, and storing one enables no operation.
--
-- RLS is enabled with deny-direct policies for anon and authenticated, and
-- every grant to those roles is revoked. The backend (service_role, which
-- bypasses RLS) is the only reader/writer and predicates tenant + leaf
-- explicitly.
--
-- Reversible until contract: rollback drops the two tables, their triggers and
-- the three trigger functions; no existing column is changed.


CREATE UNIQUE INDEX IF NOT EXISTS idx_organizations_tenant_org_identity
  ON public.organizations (tenant_id, id);

-- ---------------------------------------------------------------------------
-- FR-003 / FR-004: taxonomy versions (O-62-1 closed enum + optional label).
-- ---------------------------------------------------------------------------
CREATE TABLE public.institution_taxonomy_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  version_no INTEGER NOT NULL,
  institution_type TEXT NOT NULL,
  local_label TEXT,
  operation_id TEXT NOT NULL,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT institution_taxonomy_versions_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT institution_taxonomy_versions_org_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT institution_taxonomy_versions_type_check
    CHECK (institution_type IN ('PRE_PRIMARY', 'PRIMARY', 'SECONDARY', 'COLLEGE', 'POLYTECHNIC', 'TVET', 'UNIVERSITY')),
  CONSTRAINT institution_taxonomy_versions_label_check
    CHECK (local_label IS NULL OR char_length(local_label) BETWEEN 1 AND 120),
  CONSTRAINT institution_taxonomy_versions_version_check CHECK (version_no >= 1),
  CONSTRAINT institution_taxonomy_versions_version_key UNIQUE (organization_id, version_no),
  CONSTRAINT institution_taxonomy_versions_intent_key UNIQUE (tenant_id, intent_id)
);
CREATE INDEX institution_taxonomy_versions_scope_idx
  ON public.institution_taxonomy_versions (tenant_id, organization_id, version_no DESC);

-- ---------------------------------------------------------------------------
-- FR-005: policy versions. A version's window is [effective_from,
-- min(effective_to, next.effective_from)); effective_from strictly increases
-- per leaf, so windows never overlap.
-- ---------------------------------------------------------------------------
CREATE TABLE public.institution_policy_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  version_no INTEGER NOT NULL,
  effective_from TIMESTAMPTZ NOT NULL,
  effective_to TIMESTAMPTZ,
  age_policy JSONB NOT NULL,
  guardian_policy JSONB NOT NULL,
  calendar_policy JSONB NOT NULL,
  grading_policy JSONB NOT NULL,
  attendance_policy JSONB NOT NULL,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT institution_policy_versions_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT institution_policy_versions_org_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT institution_policy_versions_window_check
    CHECK (effective_to IS NULL OR effective_to > effective_from),
  CONSTRAINT institution_policy_versions_elements_check CHECK (
    jsonb_typeof(age_policy) = 'object' AND age_policy ? 'age_of_majority_years'
    AND jsonb_typeof(guardian_policy) = 'object'
      AND guardian_policy ? 'minor_requires_guardian'
      AND guardian_policy ? 'adult_guardian_access'
    AND jsonb_typeof(calendar_policy) = 'object'
      AND calendar_policy ? 'calendar_ref' AND calendar_policy ? 'timezone'
    AND jsonb_typeof(grading_policy) = 'object' AND grading_policy ? 'grading_scheme_ref'
    AND jsonb_typeof(attendance_policy) = 'object'
      AND attendance_policy ? 'attendance_mode'
      AND attendance_policy ? 'notify_guardian_of_minor_absence'
  ),
  CONSTRAINT institution_policy_versions_version_check CHECK (version_no >= 1),
  CONSTRAINT institution_policy_versions_version_key UNIQUE (organization_id, version_no),
  CONSTRAINT institution_policy_versions_from_key UNIQUE (organization_id, effective_from),
  CONSTRAINT institution_policy_versions_intent_key UNIQUE (tenant_id, organization_id, intent_id)
);
CREATE INDEX institution_policy_versions_scope_idx
  ON public.institution_policy_versions (tenant_id, organization_id, version_no DESC);
CREATE INDEX institution_policy_versions_effective_idx
  ON public.institution_policy_versions (tenant_id, organization_id, effective_from DESC);

-- ---------------------------------------------------------------------------
-- Integrity triggers: immutable rows, school-leaf only, ordered policy windows.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.institution_versions_immutable()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  RAISE EXCEPTION 'institution version rows are immutable; append a new version'
    USING ERRCODE = '55000';
END;
$$;

CREATE OR REPLACE FUNCTION public.institution_versions_require_school_leaf()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.organizations o
    WHERE o.id = NEW.organization_id
      AND o.tenant_id = NEW.tenant_id
      AND o.type = 'school'
  ) THEN
    RAISE EXCEPTION 'institution versions attach only to a same-tenant school leaf'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.institution_policy_versions_ordered()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.institution_policy_versions p
    WHERE p.tenant_id = NEW.tenant_id
      AND p.organization_id = NEW.organization_id
      AND p.effective_from >= NEW.effective_from
  ) THEN
    RAISE EXCEPTION 'a policy version must start after every earlier version'
      USING ERRCODE = '23505';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER institution_taxonomy_versions_immutable
  BEFORE UPDATE OR DELETE ON public.institution_taxonomy_versions
  FOR EACH ROW EXECUTE FUNCTION public.institution_versions_immutable();
CREATE TRIGGER institution_taxonomy_versions_school_leaf
  BEFORE INSERT ON public.institution_taxonomy_versions
  FOR EACH ROW EXECUTE FUNCTION public.institution_versions_require_school_leaf();

CREATE TRIGGER institution_policy_versions_immutable
  BEFORE UPDATE OR DELETE ON public.institution_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.institution_versions_immutable();
CREATE TRIGGER institution_policy_versions_school_leaf
  BEFORE INSERT ON public.institution_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.institution_versions_require_school_leaf();
CREATE TRIGGER institution_policy_versions_ordered
  BEFORE INSERT ON public.institution_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.institution_policy_versions_ordered();

REVOKE ALL ON FUNCTION public.institution_versions_immutable() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.institution_versions_require_school_leaf() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.institution_policy_versions_ordered() FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- RLS: static, per table. No direct client access.
-- ---------------------------------------------------------------------------
ALTER TABLE public.institution_taxonomy_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.institution_policy_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY institution_taxonomy_versions_deny_direct
  ON public.institution_taxonomy_versions
  AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);
CREATE POLICY institution_policy_versions_deny_direct
  ON public.institution_policy_versions
  AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);

REVOKE ALL ON TABLE public.institution_taxonomy_versions FROM anon, authenticated;
REVOKE ALL ON TABLE public.institution_policy_versions FROM anon, authenticated;

GRANT SELECT, INSERT ON TABLE public.institution_taxonomy_versions TO service_role;
GRANT SELECT, INSERT ON TABLE public.institution_policy_versions TO service_role;


COMMIT;
