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


-- =====================================================================
-- Section: g2 FR-009/010/011/013/014 network, assignment, communication, merchant
-- =====================================================================
-- BPB-INSTITUTION-MODEL (feature 62) FR-009, FR-010, FR-011, FR-013, FR-014:
-- separately authorized staff-to-leaf assignments, communication compositions
-- with server-derived audience snapshots, and merchant bindings.
--
-- Expand-only. Every table is tenant- AND leaf-scoped (tenant_id plus the
-- ADR-006 leaf organization_id) with a composite same-scope foreign key onto
-- organizations(tenant_id, id) (index idx_organizations_tenant_org_identity,
-- created by 20261110105130_institution_model_outcome_records.sql). A trigger
-- enforces that the organization is a NON-GROUP leaf of the same tenant (a
-- CHECK cannot read another table). Nothing here grants an operation.
--
-- RLS is enabled with a restrictive deny-direct policy for anon/authenticated
-- and every grant to those roles is revoked. The backend (service_role, which
-- bypasses RLS) is the only reader/writer and predicates tenant + leaf.
--
-- Reversible until contract: rollback drops the four tables, the trigger
-- function and the indexes below; no existing column is changed.


CREATE UNIQUE INDEX IF NOT EXISTS idx_organizations_tenant_org_identity
  ON public.organizations (tenant_id, id);

CREATE OR REPLACE FUNCTION public.institution_authority_assert_leaf()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.organizations o
    WHERE o.id = NEW.organization_id
      AND o.tenant_id = NEW.tenant_id
      AND o.type <> 'group'
  ) THEN
    RAISE EXCEPTION 'organization % is not a non-group leaf of tenant %',
      NEW.organization_id, NEW.tenant_id
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.institution_authority_assert_leaf() FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- FR-010: effective-dated staff-to-leaf assignment for one exact operation.
-- ---------------------------------------------------------------------------
CREATE TABLE public.staff_leaf_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  staff_user_id UUID NOT NULL,
  operation_id TEXT NOT NULL,
  effective_from TIMESTAMPTZ NOT NULL,
  effective_to TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  revoked_by UUID,
  revocation_reason TEXT,
  revocation_intent_id UUID,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT staff_leaf_assignments_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT staff_leaf_assignments_org_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT staff_leaf_assignments_interval_check
    CHECK (effective_to IS NULL OR effective_from < effective_to),
  CONSTRAINT staff_leaf_assignments_revocation_check
    CHECK ((revoked_at IS NULL) = (revoked_by IS NULL)),
  CONSTRAINT staff_leaf_assignments_intent_key
    UNIQUE (tenant_id, organization_id, intent_id)
);
CREATE INDEX staff_leaf_assignments_current_idx
  ON public.staff_leaf_assignments
  (tenant_id, organization_id, staff_user_id, operation_id, effective_from)
  WHERE revoked_at IS NULL;
CREATE TRIGGER staff_leaf_assignments_leaf_check
  BEFORE INSERT OR UPDATE OF tenant_id, organization_id
  ON public.staff_leaf_assignments
  FOR EACH ROW EXECUTE FUNCTION public.institution_authority_assert_leaf();

-- ---------------------------------------------------------------------------
-- FR-011: exact versioned content for one purpose; audience derived by NestJS.
-- ---------------------------------------------------------------------------
CREATE TABLE public.communication_compositions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  purpose_id TEXT NOT NULL,
  channel TEXT NOT NULL,
  content_version INTEGER NOT NULL,
  content_digest TEXT NOT NULL,
  subject TEXT,
  body TEXT NOT NULL,
  audience_count INTEGER NOT NULL DEFAULT 0,
  author_id UUID NOT NULL,
  intent_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT communication_compositions_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT communication_compositions_org_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT communication_compositions_version_check CHECK (content_version >= 1),
  CONSTRAINT communication_compositions_audience_check CHECK (audience_count >= 0),
  CONSTRAINT communication_compositions_intent_key
    UNIQUE (tenant_id, organization_id, intent_id),
  CONSTRAINT communication_compositions_scope_key
    UNIQUE (tenant_id, organization_id, id)
);
CREATE TRIGGER communication_compositions_leaf_check
  BEFORE INSERT OR UPDATE OF tenant_id, organization_id
  ON public.communication_compositions
  FOR EACH ROW EXECUTE FUNCTION public.institution_authority_assert_leaf();

CREATE TABLE public.communication_audience_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  composition_id UUID NOT NULL,
  consent_id UUID NOT NULL,
  subject_id UUID NOT NULL,
  recipient_id UUID NOT NULL,
  consent_updated_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'eligible',
  denial_reason TEXT,
  sandbox_receipt_ref TEXT,
  dispatch_intent_id UUID,
  dispatched_by UUID,
  dispatched_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT communication_audience_snapshots_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT communication_audience_snapshots_org_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT communication_audience_snapshots_composition_fkey
    FOREIGN KEY (tenant_id, organization_id, composition_id)
    REFERENCES public.communication_compositions(tenant_id, organization_id, id)
    ON DELETE CASCADE,
  CONSTRAINT communication_audience_snapshots_status_check
    CHECK (status IN ('eligible', 'dispatching', 'sent_sandbox', 'denied')),
  CONSTRAINT communication_audience_snapshots_denial_check
    CHECK ((status = 'denied') = (denial_reason IS NOT NULL)),
  CONSTRAINT communication_audience_snapshots_member_key
    UNIQUE (composition_id, subject_id, recipient_id)
);
CREATE INDEX communication_audience_snapshots_pending_idx
  ON public.communication_audience_snapshots
  (tenant_id, organization_id, composition_id, status, id);
CREATE INDEX communication_audience_snapshots_intent_idx
  ON public.communication_audience_snapshots
  (tenant_id, organization_id, composition_id, dispatch_intent_id)
  WHERE dispatch_intent_id IS NOT NULL;
CREATE TRIGGER communication_audience_snapshots_leaf_check
  BEFORE INSERT OR UPDATE OF tenant_id, organization_id
  ON public.communication_audience_snapshots
  FOR EACH ROW EXECUTE FUNCTION public.institution_authority_assert_leaf();

-- ---------------------------------------------------------------------------
-- FR-013 / FR-014: merchant owner/account/environment bound to one leaf and
-- one provider operation by an independent approver.
-- ---------------------------------------------------------------------------
CREATE TABLE public.merchant_bindings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  provider_operation_id TEXT NOT NULL,
  environment TEXT NOT NULL,
  merchant_owner_ref TEXT NOT NULL,
  merchant_account_ref TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'proposed',
  binding_digest TEXT NOT NULL,
  owner_verification_ref TEXT,
  proposed_by UUID NOT NULL,
  approved_by UUID,
  approved_at TIMESTAMPTZ,
  effective_from TIMESTAMPTZ,
  effective_to TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  revoked_by UUID,
  revocation_reason TEXT,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  approval_intent_id UUID,
  revocation_intent_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT merchant_bindings_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT merchant_bindings_org_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT merchant_bindings_state_check
    CHECK (state IN ('proposed', 'active', 'superseded', 'revoked')),
  CONSTRAINT merchant_bindings_environment_check
    CHECK (environment IN ('sandbox', 'production')),
  CONSTRAINT merchant_bindings_independent_approver_check
    CHECK (approved_by IS NULL OR approved_by <> proposed_by),
  CONSTRAINT merchant_bindings_active_check
    CHECK (state <> 'active' OR (approved_by IS NOT NULL AND effective_from IS NOT NULL
      AND owner_verification_ref IS NOT NULL AND revoked_at IS NULL)),
  CONSTRAINT merchant_bindings_window_check
    CHECK (effective_to IS NULL OR effective_from IS NULL OR effective_from <= effective_to),
  CONSTRAINT merchant_bindings_revocation_check
    CHECK ((state = 'revoked') = (revoked_at IS NOT NULL)),
  CONSTRAINT merchant_bindings_intent_key
    UNIQUE (tenant_id, organization_id, intent_id)
);
-- Only one effective binding per leaf and provider operation.
CREATE UNIQUE INDEX merchant_bindings_one_active_key
  ON public.merchant_bindings (tenant_id, organization_id, provider_operation_id)
  WHERE state = 'active';
CREATE INDEX merchant_bindings_scope_idx
  ON public.merchant_bindings (tenant_id, organization_id, id);
CREATE TRIGGER merchant_bindings_leaf_check
  BEFORE INSERT OR UPDATE OF tenant_id, organization_id
  ON public.merchant_bindings
  FOR EACH ROW EXECUTE FUNCTION public.institution_authority_assert_leaf();

-- ---------------------------------------------------------------------------
-- RLS: static, per table. Deny every direct client path.
-- ---------------------------------------------------------------------------
ALTER TABLE public.staff_leaf_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communication_compositions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communication_audience_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.merchant_bindings ENABLE ROW LEVEL SECURITY;

CREATE POLICY staff_leaf_assignments_deny_direct ON public.staff_leaf_assignments
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY communication_compositions_deny_direct ON public.communication_compositions
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY communication_audience_snapshots_deny_direct ON public.communication_audience_snapshots
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY merchant_bindings_deny_direct ON public.merchant_bindings
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON TABLE public.staff_leaf_assignments FROM anon, authenticated;
REVOKE ALL ON TABLE public.communication_compositions FROM anon, authenticated;
REVOKE ALL ON TABLE public.communication_audience_snapshots FROM anon, authenticated;
REVOKE ALL ON TABLE public.merchant_bindings FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.staff_leaf_assignments TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.communication_compositions TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.communication_audience_snapshots TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.merchant_bindings TO service_role;


-- =====================================================================
-- Section: g3 FR-006/007/008 authority rule versions
-- =====================================================================
-- BPB-INSTITUTION-MODEL (feature 62) FR-006, FR-007, FR-008 / US-62.4:
-- versioned accreditor vocabularies, regulator authority versions,
-- certification rule versions and curriculum rule versions.
--
-- Expand-only. Every table is tenant- AND leaf-scoped (tenant_id plus the
-- ADR-006 leaf organization_id) with composite same-scope foreign keys. Rows
-- are immutable: a change is a new version (unique version_no per subject,
-- supersedes_id to the prior version). Nothing is seeded: no regulator,
-- accreditor, threshold, composition, duration, credit total or grade scale
-- (open question 2 / LB-04-FACTS). Composition and curriculum rules are DATA
-- of the selected authority version; there is no column default for them.
--
-- RLS is enabled with a restrictive deny-direct policy for anon/authenticated
-- and every grant to those roles is revoked. The backend (service_role, which
-- bypasses RLS) is the only reader/writer and predicates tenant + leaf
-- explicitly (FR-020).
--
-- Reversible until contract: a rollback drops the four tables, the three
-- functions and the two identity indexes added below; no existing column is
-- changed.


CREATE UNIQUE INDEX IF NOT EXISTS idx_organizations_tenant_org_identity
  ON public.organizations (tenant_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS programs_tenant_org_id_key
  ON public.programs (tenant_id, organization_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS academic_programs_tenant_id_key
  ON public.academic_programs (tenant_id, id);

-- ---------------------------------------------------------------------------
-- FR-006: competency vocabulary versions, per accreditor (stable accreditor_id).
-- ---------------------------------------------------------------------------
CREATE TABLE public.accreditor_vocabulary_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  accreditor_id UUID NOT NULL,
  version_no INTEGER NOT NULL,
  supersedes_id UUID,
  accreditor_name TEXT NOT NULL,
  source_document_ref TEXT NOT NULL,
  competencies JSONB NOT NULL,
  result_terms JSONB NOT NULL,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT accreditor_vocabulary_versions_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT accreditor_vocabulary_versions_org_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT accreditor_vocabulary_versions_scope_key
    UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT accreditor_vocabulary_versions_supersedes_fkey
    FOREIGN KEY (tenant_id, organization_id, supersedes_id)
    REFERENCES public.accreditor_vocabulary_versions(tenant_id, organization_id, id),
  CONSTRAINT accreditor_vocabulary_versions_version_check CHECK (version_no >= 1),
  CONSTRAINT accreditor_vocabulary_versions_first_check
    CHECK ((version_no = 1) = (supersedes_id IS NULL)),
  CONSTRAINT accreditor_vocabulary_versions_shape_check
    CHECK (jsonb_typeof(competencies) = 'array' AND jsonb_array_length(competencies) > 0
       AND jsonb_typeof(result_terms) = 'array' AND jsonb_array_length(result_terms) > 0),
  CONSTRAINT accreditor_vocabulary_versions_source_check
    CHECK (length(btrim(source_document_ref)) > 0),
  CONSTRAINT accreditor_vocabulary_versions_version_key
    UNIQUE (tenant_id, organization_id, accreditor_id, version_no),
  CONSTRAINT accreditor_vocabulary_versions_intent_key
    UNIQUE (tenant_id, organization_id, intent_id)
);

-- ---------------------------------------------------------------------------
-- FR-007: regulator authority versions (reviewed data; none seeded).
-- ---------------------------------------------------------------------------
CREATE TABLE public.regulator_authority_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  regulator_id UUID NOT NULL,
  version_no INTEGER NOT NULL,
  supersedes_id UUID,
  regulator_name TEXT NOT NULL,
  jurisdiction_country CHAR(2) NOT NULL,
  effective_from DATE NOT NULL,
  source_document_ref TEXT NOT NULL,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT regulator_authority_versions_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT regulator_authority_versions_org_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT regulator_authority_versions_scope_key
    UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT regulator_authority_versions_supersedes_fkey
    FOREIGN KEY (tenant_id, organization_id, supersedes_id)
    REFERENCES public.regulator_authority_versions(tenant_id, organization_id, id),
  CONSTRAINT regulator_authority_versions_version_check CHECK (version_no >= 1),
  CONSTRAINT regulator_authority_versions_first_check
    CHECK ((version_no = 1) = (supersedes_id IS NULL)),
  CONSTRAINT regulator_authority_versions_country_check
    CHECK (jurisdiction_country ~ '^[A-Z]{2}$'),
  CONSTRAINT regulator_authority_versions_source_check
    CHECK (length(btrim(source_document_ref)) > 0),
  CONSTRAINT regulator_authority_versions_version_key
    UNIQUE (tenant_id, organization_id, regulator_id, version_no),
  CONSTRAINT regulator_authority_versions_intent_key
    UNIQUE (tenant_id, organization_id, intent_id)
);

-- ---------------------------------------------------------------------------
-- FR-007: certification rule versions per TVET programme. Both authority
-- bindings are NOT NULL and same-scope: a rule without an exact regulator
-- authority version and vocabulary version cannot exist.
-- ---------------------------------------------------------------------------
CREATE TABLE public.certification_rule_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  programme_id UUID NOT NULL,
  version_no INTEGER NOT NULL,
  supersedes_id UUID,
  regulator_authority_version_id UUID NOT NULL,
  accreditor_vocabulary_version_id UUID NOT NULL,
  composition_rule JSONB NOT NULL,
  source_document_ref TEXT NOT NULL,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT certification_rule_versions_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT certification_rule_versions_org_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT certification_rule_versions_programme_fkey
    FOREIGN KEY (tenant_id, organization_id, programme_id)
    REFERENCES public.programs(tenant_id, organization_id, id) ON DELETE NO ACTION,
  CONSTRAINT certification_rule_versions_regulator_fkey
    FOREIGN KEY (tenant_id, organization_id, regulator_authority_version_id)
    REFERENCES public.regulator_authority_versions(tenant_id, organization_id, id),
  CONSTRAINT certification_rule_versions_vocabulary_fkey
    FOREIGN KEY (tenant_id, organization_id, accreditor_vocabulary_version_id)
    REFERENCES public.accreditor_vocabulary_versions(tenant_id, organization_id, id),
  CONSTRAINT certification_rule_versions_scope_key
    UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT certification_rule_versions_supersedes_fkey
    FOREIGN KEY (tenant_id, organization_id, supersedes_id)
    REFERENCES public.certification_rule_versions(tenant_id, organization_id, id),
  CONSTRAINT certification_rule_versions_version_check CHECK (version_no >= 1),
  CONSTRAINT certification_rule_versions_first_check
    CHECK ((version_no = 1) = (supersedes_id IS NULL)),
  CONSTRAINT certification_rule_versions_shape_check
    CHECK (jsonb_typeof(composition_rule) = 'object'
       AND composition_rule ? 'operator'
       AND composition_rule ? 'components'
       AND composition_rule ? 'award_term'
       AND composition_rule ? 'not_awarded_term'),
  CONSTRAINT certification_rule_versions_source_check
    CHECK (length(btrim(source_document_ref)) > 0),
  CONSTRAINT certification_rule_versions_version_key
    UNIQUE (tenant_id, organization_id, programme_id, version_no),
  CONSTRAINT certification_rule_versions_intent_key
    UNIQUE (tenant_id, organization_id, intent_id)
);

-- ---------------------------------------------------------------------------
-- FR-008: curriculum rule versions per university/polytechnic programme.
-- All five elements are NOT NULL objects; none has a default.
-- ---------------------------------------------------------------------------
CREATE TABLE public.curriculum_rule_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  programme_id UUID NOT NULL,
  version_no INTEGER NOT NULL,
  supersedes_id UUID,
  duration JSONB NOT NULL,
  credit JSONB NOT NULL,
  grading JSONB NOT NULL,
  practical JSONB NOT NULL,
  attachment JSONB NOT NULL,
  source_document_ref TEXT NOT NULL,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT curriculum_rule_versions_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT curriculum_rule_versions_org_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT curriculum_rule_versions_programme_fkey
    FOREIGN KEY (tenant_id, programme_id)
    REFERENCES public.academic_programs(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT curriculum_rule_versions_scope_key
    UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT curriculum_rule_versions_supersedes_fkey
    FOREIGN KEY (tenant_id, organization_id, supersedes_id)
    REFERENCES public.curriculum_rule_versions(tenant_id, organization_id, id),
  CONSTRAINT curriculum_rule_versions_version_check CHECK (version_no >= 1),
  CONSTRAINT curriculum_rule_versions_first_check
    CHECK ((version_no = 1) = (supersedes_id IS NULL)),
  CONSTRAINT curriculum_rule_versions_shape_check
    CHECK (jsonb_typeof(duration) = 'object' AND jsonb_typeof(credit) = 'object'
       AND jsonb_typeof(grading) = 'object' AND jsonb_typeof(practical) = 'object'
       AND jsonb_typeof(attachment) = 'object'),
  CONSTRAINT curriculum_rule_versions_source_check
    CHECK (length(btrim(source_document_ref)) > 0),
  CONSTRAINT curriculum_rule_versions_version_key
    UNIQUE (tenant_id, organization_id, programme_id, version_no),
  CONSTRAINT curriculum_rule_versions_intent_key
    UNIQUE (tenant_id, organization_id, intent_id)
);

CREATE INDEX certification_rule_versions_regulator_idx
  ON public.certification_rule_versions (tenant_id, organization_id, regulator_authority_version_id);
CREATE INDEX certification_rule_versions_vocabulary_idx
  ON public.certification_rule_versions (tenant_id, organization_id, accreditor_vocabulary_version_id);

-- ---------------------------------------------------------------------------
-- Integrity triggers: immutable rows, school-leaf only, curriculum programme
-- owned by the same leaf (academic_programs -> department -> faculty).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.institution_rule_versions_immutable()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  RAISE EXCEPTION 'institution rule version rows are immutable; append a new version'
    USING ERRCODE = '55000';
END;
$$;

CREATE OR REPLACE FUNCTION public.institution_rule_versions_require_school_leaf()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.organizations o
    WHERE o.id = NEW.organization_id
      AND o.tenant_id = NEW.tenant_id
      AND o.type = 'school'
  ) THEN
    RAISE EXCEPTION 'institution rule versions attach only to a same-tenant school leaf'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.curriculum_rule_versions_programme_leaf()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.academic_programs p
    JOIN public.academic_departments d ON d.id = p.department_id AND d.tenant_id = p.tenant_id
    JOIN public.faculties f ON f.id = d.faculty_id AND f.tenant_id = d.tenant_id
    WHERE p.id = NEW.programme_id
      AND p.tenant_id = NEW.tenant_id
      AND f.organization_id = NEW.organization_id
  ) THEN
    RAISE EXCEPTION 'curriculum rule programme must belong to the same leaf'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER accreditor_vocabulary_versions_immutable
  BEFORE UPDATE OR DELETE ON public.accreditor_vocabulary_versions
  FOR EACH ROW EXECUTE FUNCTION public.institution_rule_versions_immutable();
CREATE TRIGGER regulator_authority_versions_immutable
  BEFORE UPDATE OR DELETE ON public.regulator_authority_versions
  FOR EACH ROW EXECUTE FUNCTION public.institution_rule_versions_immutable();
CREATE TRIGGER certification_rule_versions_immutable
  BEFORE UPDATE OR DELETE ON public.certification_rule_versions
  FOR EACH ROW EXECUTE FUNCTION public.institution_rule_versions_immutable();
CREATE TRIGGER curriculum_rule_versions_immutable
  BEFORE UPDATE OR DELETE ON public.curriculum_rule_versions
  FOR EACH ROW EXECUTE FUNCTION public.institution_rule_versions_immutable();

CREATE TRIGGER accreditor_vocabulary_versions_school_leaf
  BEFORE INSERT ON public.accreditor_vocabulary_versions
  FOR EACH ROW EXECUTE FUNCTION public.institution_rule_versions_require_school_leaf();
CREATE TRIGGER regulator_authority_versions_school_leaf
  BEFORE INSERT ON public.regulator_authority_versions
  FOR EACH ROW EXECUTE FUNCTION public.institution_rule_versions_require_school_leaf();
CREATE TRIGGER certification_rule_versions_school_leaf
  BEFORE INSERT ON public.certification_rule_versions
  FOR EACH ROW EXECUTE FUNCTION public.institution_rule_versions_require_school_leaf();
CREATE TRIGGER curriculum_rule_versions_school_leaf
  BEFORE INSERT ON public.curriculum_rule_versions
  FOR EACH ROW EXECUTE FUNCTION public.institution_rule_versions_require_school_leaf();
CREATE TRIGGER curriculum_rule_versions_programme_leaf
  BEFORE INSERT ON public.curriculum_rule_versions
  FOR EACH ROW EXECUTE FUNCTION public.curriculum_rule_versions_programme_leaf();

REVOKE ALL ON FUNCTION public.institution_rule_versions_immutable() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.institution_rule_versions_require_school_leaf() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.curriculum_rule_versions_programme_leaf() FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- RLS: static, per table. No direct client access.
-- ---------------------------------------------------------------------------
ALTER TABLE public.accreditor_vocabulary_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.regulator_authority_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certification_rule_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.curriculum_rule_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY accreditor_vocabulary_versions_deny_direct
  ON public.accreditor_vocabulary_versions
  AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);
CREATE POLICY regulator_authority_versions_deny_direct
  ON public.regulator_authority_versions
  AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);
CREATE POLICY certification_rule_versions_deny_direct
  ON public.certification_rule_versions
  AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);
CREATE POLICY curriculum_rule_versions_deny_direct
  ON public.curriculum_rule_versions
  AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);

REVOKE ALL ON TABLE public.accreditor_vocabulary_versions FROM anon, authenticated;
REVOKE ALL ON TABLE public.regulator_authority_versions FROM anon, authenticated;
REVOKE ALL ON TABLE public.certification_rule_versions FROM anon, authenticated;
REVOKE ALL ON TABLE public.curriculum_rule_versions FROM anon, authenticated;

GRANT SELECT, INSERT ON TABLE public.accreditor_vocabulary_versions TO service_role;
GRANT SELECT, INSERT ON TABLE public.regulator_authority_versions TO service_role;
GRANT SELECT, INSERT ON TABLE public.certification_rule_versions TO service_role;
GRANT SELECT, INSERT ON TABLE public.curriculum_rule_versions TO service_role;


-- =====================================================================
-- Section: g4 FR-015..019 tertiary structure versions and office facts
-- =====================================================================
-- BPB-INSTITUTION-MODEL (feature 62) FR-016, FR-017, FR-018, FR-019.
-- Group g4-tertiary-structure-appointments.
--
-- Expand-only. Every table is tenant- AND school-leaf-scoped (tenant_id plus the
-- ADR-006 leaf organization_id) with composite same-scope foreign keys, so a
-- version, an appointment or a preparation case can never reference a row of
-- another tenant or another school leaf.
--
--  * faculty_versions / department_versions: immutable drafts with a stable
--    identity (the legacy faculties.id / academic_departments.id) and an ordered
--    version_no. A superseding draft links its base through supersedes_id; one
--    base has at most one successor, so two concurrent supersessions of the same
--    base produce one ordered version and one unique-violation (the service maps
--    it to 409 TERTIARY.VERSION.CONFLICT). Publication is a separate transition
--    (draft -> published) and is the ONLY update the immutability trigger allows.
--    A department parent must be a same-leaf version (composite FK) and the
--    cycle-check trigger refuses a parent chain that reaches the new row's own
--    stable identity. Legacy faculties/departments rows are never rewritten.
--  * academic_office_appointments: an effective-dated, versioned office FACT. It
--    has no grant, role or permission column: recording or ending it changes no
--    authority. The only update allowed is ending it once.
--  * registration_preparation_cases / registration_checklist_items /
--    registration_evidence_bindings: preparation records only. Nothing here is a
--    registration, eligibility decision or licence. The profile row stays
--    disabled (decision O-62-5) until a named regulator checklist exists.
--
-- RLS is enabled on every table with a static RESTRICTIVE deny-direct policy for
-- anon and authenticated and every grant to those roles revoked. The backend
-- (service_role, which bypasses RLS) is the only reader/writer and predicates
-- tenant + school leaf + resource explicitly (FR-015, FR-020).
--
-- Reversible until contract: a rollback drops the six tables, their trigger
-- functions and the identity indexes added below; no existing column changes.
--
-- Not done here (depends on group g2): staff_leaf_assignments is created by the
-- staff-assignment migration. academic_office_appointments.staff_assignment_id
-- therefore carries no FK in this file; the integrator adds
-- academic_office_appointments_assignment_fkey after both migrations land
-- (see .git/p5-stage/g4-tertiary-structure-appointments/wiring.md).


-- Composite identity targets for same-scope foreign keys.
CREATE UNIQUE INDEX IF NOT EXISTS idx_organizations_tenant_org_identity
  ON public.organizations (tenant_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_faculties_tenant_org_identity
  ON public.faculties (tenant_id, organization_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_academic_departments_tenant_identity
  ON public.academic_departments (tenant_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_staff_tenant_org_identity
  ON public.staff (tenant_id, organization_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_students_tenant_org_identity
  ON public.students (tenant_id, organization_id, id);

-- ---------------------------------------------------------------------------
-- FR-016: faculty (school-unit) versions.
-- ---------------------------------------------------------------------------
CREATE TABLE public.faculty_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  stable_id UUID NOT NULL,
  version_no INTEGER NOT NULL,
  supersedes_id UUID,
  faculty_name VARCHAR(255) NOT NULL,
  faculty_code VARCHAR(50) NOT NULL,
  description TEXT,
  publication_state TEXT NOT NULL DEFAULT 'draft',
  published_at TIMESTAMPTZ,
  published_by UUID,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT faculty_versions_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT faculty_versions_org_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT faculty_versions_stable_fkey
    FOREIGN KEY (tenant_id, organization_id, stable_id)
    REFERENCES public.faculties(tenant_id, organization_id, id) ON DELETE NO ACTION,
  CONSTRAINT faculty_versions_scope_identity_key
    UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT faculty_versions_identity_key
    UNIQUE (organization_id, stable_id, version_no),
  CONSTRAINT faculty_versions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT faculty_versions_successor_key UNIQUE (supersedes_id),
  CONSTRAINT faculty_versions_supersedes_fkey
    FOREIGN KEY (tenant_id, organization_id, supersedes_id)
    REFERENCES public.faculty_versions(tenant_id, organization_id, id) ON DELETE NO ACTION,
  CONSTRAINT faculty_versions_version_no_check CHECK (version_no >= 1),
  CONSTRAINT faculty_versions_chain_check
    CHECK ((version_no = 1) = (supersedes_id IS NULL)),
  CONSTRAINT faculty_versions_state_check
    CHECK (publication_state IN ('draft', 'published')),
  CONSTRAINT faculty_versions_publication_check
    CHECK ((publication_state = 'published')
      = (published_at IS NOT NULL AND published_by IS NOT NULL))
);
CREATE INDEX faculty_versions_history_idx
  ON public.faculty_versions (tenant_id, organization_id, stable_id, version_no DESC);

-- ---------------------------------------------------------------------------
-- FR-017: department / trade versions.
-- ---------------------------------------------------------------------------
CREATE TABLE public.department_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  stable_id UUID NOT NULL,
  version_no INTEGER NOT NULL,
  supersedes_id UUID,
  department_name VARCHAR(255) NOT NULL,
  department_code VARCHAR(50) NOT NULL,
  description TEXT,
  structure_model TEXT NOT NULL,
  structure_rule_ref TEXT NOT NULL,
  faculty_version_id UUID,
  parent_department_version_id UUID,
  publication_state TEXT NOT NULL DEFAULT 'draft',
  published_at TIMESTAMPTZ,
  published_by UUID,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT department_versions_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT department_versions_org_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT department_versions_stable_fkey
    FOREIGN KEY (tenant_id, stable_id)
    REFERENCES public.academic_departments(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT department_versions_scope_identity_key
    UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT department_versions_identity_key
    UNIQUE (organization_id, stable_id, version_no),
  CONSTRAINT department_versions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT department_versions_successor_key UNIQUE (supersedes_id),
  CONSTRAINT department_versions_supersedes_fkey
    FOREIGN KEY (tenant_id, organization_id, supersedes_id)
    REFERENCES public.department_versions(tenant_id, organization_id, id) ON DELETE NO ACTION,
  -- Same-leaf parents only: the composite keys carry organization_id.
  CONSTRAINT department_versions_faculty_fkey
    FOREIGN KEY (tenant_id, organization_id, faculty_version_id)
    REFERENCES public.faculty_versions(tenant_id, organization_id, id) ON DELETE NO ACTION,
  CONSTRAINT department_versions_parent_fkey
    FOREIGN KEY (tenant_id, organization_id, parent_department_version_id)
    REFERENCES public.department_versions(tenant_id, organization_id, id) ON DELETE NO ACTION,
  CONSTRAINT department_versions_version_no_check CHECK (version_no >= 1),
  CONSTRAINT department_versions_chain_check
    CHECK ((version_no = 1) = (supersedes_id IS NULL)),
  CONSTRAINT department_versions_model_check
    CHECK (structure_model IN ('flat', 'parented')),
  CONSTRAINT department_versions_parented_faculty_check
    CHECK (structure_model <> 'parented' OR faculty_version_id IS NOT NULL),
  CONSTRAINT department_versions_self_parent_check
    CHECK (parent_department_version_id IS DISTINCT FROM id),
  CONSTRAINT department_versions_state_check
    CHECK (publication_state IN ('draft', 'published')),
  CONSTRAINT department_versions_publication_check
    CHECK ((publication_state = 'published')
      = (published_at IS NOT NULL AND published_by IS NOT NULL))
);
CREATE INDEX department_versions_history_idx
  ON public.department_versions (tenant_id, organization_id, stable_id, version_no DESC);
CREATE INDEX department_versions_parent_idx
  ON public.department_versions (tenant_id, organization_id, parent_department_version_id);

-- ---------------------------------------------------------------------------
-- FR-018: academic-office appointments (facts; no grant columns).
-- ---------------------------------------------------------------------------
CREATE TABLE public.academic_office_appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  stable_id UUID NOT NULL,
  version_no INTEGER NOT NULL,
  supersedes_id UUID,
  office_code TEXT NOT NULL,
  unit_kind TEXT NOT NULL,
  unit_stable_id UUID NOT NULL,
  faculty_version_id UUID,
  department_version_id UUID,
  staff_id UUID NOT NULL,
  staff_assignment_id UUID NOT NULL,
  policy_ref TEXT NOT NULL,
  effective_from TIMESTAMPTZ NOT NULL,
  effective_to TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  ended_by UUID,
  end_reason TEXT,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT academic_office_appointments_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT academic_office_appointments_org_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT academic_office_appointments_staff_fkey
    FOREIGN KEY (tenant_id, organization_id, staff_id)
    REFERENCES public.staff(tenant_id, organization_id, id) ON DELETE NO ACTION,
  CONSTRAINT academic_office_appointments_faculty_fkey
    FOREIGN KEY (tenant_id, organization_id, faculty_version_id)
    REFERENCES public.faculty_versions(tenant_id, organization_id, id) ON DELETE NO ACTION,
  CONSTRAINT academic_office_appointments_department_fkey
    FOREIGN KEY (tenant_id, organization_id, department_version_id)
    REFERENCES public.department_versions(tenant_id, organization_id, id) ON DELETE NO ACTION,
  CONSTRAINT academic_office_appointments_scope_identity_key
    UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT academic_office_appointments_identity_key
    UNIQUE (organization_id, stable_id, version_no),
  CONSTRAINT academic_office_appointments_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT academic_office_appointments_successor_key UNIQUE (supersedes_id),
  CONSTRAINT academic_office_appointments_supersedes_fkey
    FOREIGN KEY (tenant_id, organization_id, supersedes_id)
    REFERENCES public.academic_office_appointments(tenant_id, organization_id, id) ON DELETE NO ACTION,
  CONSTRAINT academic_office_appointments_version_no_check CHECK (version_no >= 1),
  CONSTRAINT academic_office_appointments_chain_check
    CHECK ((version_no = 1) = (supersedes_id IS NULL)),
  CONSTRAINT academic_office_appointments_office_check
    CHECK (office_code IN ('DEAN', 'ASSOCIATE_DEAN', 'DEPARTMENT_CHAIR', 'DEPUTY_DEPARTMENT_CHAIR')),
  CONSTRAINT academic_office_appointments_unit_check
    CHECK (
      (unit_kind = 'faculty' AND faculty_version_id IS NOT NULL AND department_version_id IS NULL)
      OR (unit_kind = 'department' AND department_version_id IS NOT NULL AND faculty_version_id IS NULL)
    ),
  CONSTRAINT academic_office_appointments_interval_check
    CHECK (effective_to IS NULL OR effective_to > effective_from),
  CONSTRAINT academic_office_appointments_end_check
    CHECK ((ended_at IS NULL) = (ended_by IS NULL))
);
CREATE INDEX academic_office_appointments_office_idx
  ON public.academic_office_appointments
    (tenant_id, organization_id, unit_stable_id, office_code, effective_from DESC);
CREATE INDEX academic_office_appointments_staff_idx
  ON public.academic_office_appointments (tenant_id, organization_id, staff_id);

-- ---------------------------------------------------------------------------
-- FR-019: professional-registration PREPARATION (disabled by profile, O-62-5).
-- ---------------------------------------------------------------------------
CREATE TABLE public.registration_preparation_cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  stable_id UUID NOT NULL,
  version_no INTEGER NOT NULL,
  supersedes_id UUID,
  learner_student_id UUID NOT NULL,
  prepared_by UUID NOT NULL,
  preparer_kind TEXT NOT NULL,
  delegation_ref TEXT,
  regulator_ref TEXT NOT NULL,
  jurisdiction_code TEXT NOT NULL,
  route_ref TEXT NOT NULL,
  checklist_version_ref TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'open',
  stale_reason TEXT,
  stale_at TIMESTAMPTZ,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT registration_preparation_cases_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT registration_preparation_cases_org_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT registration_preparation_cases_learner_fkey
    FOREIGN KEY (tenant_id, organization_id, learner_student_id)
    REFERENCES public.students(tenant_id, organization_id, id) ON DELETE NO ACTION,
  CONSTRAINT registration_preparation_cases_scope_identity_key
    UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT registration_preparation_cases_identity_key
    UNIQUE (organization_id, stable_id, version_no),
  CONSTRAINT registration_preparation_cases_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT registration_preparation_cases_successor_key UNIQUE (supersedes_id),
  CONSTRAINT registration_preparation_cases_supersedes_fkey
    FOREIGN KEY (tenant_id, organization_id, supersedes_id)
    REFERENCES public.registration_preparation_cases(tenant_id, organization_id, id) ON DELETE NO ACTION,
  CONSTRAINT registration_preparation_cases_version_no_check CHECK (version_no >= 1),
  CONSTRAINT registration_preparation_cases_chain_check
    CHECK ((version_no = 1) = (supersedes_id IS NULL)),
  CONSTRAINT registration_preparation_cases_preparer_check
    CHECK (preparer_kind IN ('learner', 'delegated_advisor')),
  CONSTRAINT registration_preparation_cases_delegation_check
    CHECK (preparer_kind <> 'delegated_advisor' OR delegation_ref IS NOT NULL),
  CONSTRAINT registration_preparation_cases_state_check
    CHECK (state IN ('open', 'stale')),
  CONSTRAINT registration_preparation_cases_stale_check
    CHECK ((state = 'stale') = (stale_at IS NOT NULL AND stale_reason IS NOT NULL))
);
CREATE INDEX registration_preparation_cases_learner_idx
  ON public.registration_preparation_cases (tenant_id, organization_id, learner_student_id);

CREATE TABLE public.registration_checklist_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  case_id UUID NOT NULL,
  item_key TEXT NOT NULL,
  item_label TEXT NOT NULL,
  evidence_kind TEXT NOT NULL,
  requires_verified BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT registration_checklist_items_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT registration_checklist_items_org_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT registration_checklist_items_case_fkey
    FOREIGN KEY (tenant_id, organization_id, case_id)
    REFERENCES public.registration_preparation_cases(tenant_id, organization_id, id) ON DELETE NO ACTION,
  CONSTRAINT registration_checklist_items_scope_identity_key
    UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT registration_checklist_items_item_key UNIQUE (case_id, item_key),
  CONSTRAINT registration_checklist_items_kind_check
    CHECK (evidence_kind IN ('qualification', 'placement', 'identity', 'other'))
);

CREATE TABLE public.registration_evidence_bindings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  case_id UUID NOT NULL,
  checklist_item_id UUID NOT NULL,
  evidence_source TEXT NOT NULL,
  evidence_ref TEXT NOT NULL,
  verification_state TEXT NOT NULL,
  verification_source_ref TEXT,
  verified_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  supersedes_id UUID,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT registration_evidence_bindings_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT registration_evidence_bindings_org_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT registration_evidence_bindings_case_fkey
    FOREIGN KEY (tenant_id, organization_id, case_id)
    REFERENCES public.registration_preparation_cases(tenant_id, organization_id, id) ON DELETE NO ACTION,
  CONSTRAINT registration_evidence_bindings_item_fkey
    FOREIGN KEY (tenant_id, organization_id, checklist_item_id)
    REFERENCES public.registration_checklist_items(tenant_id, organization_id, id) ON DELETE NO ACTION,
  CONSTRAINT registration_evidence_bindings_scope_identity_key
    UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT registration_evidence_bindings_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT registration_evidence_bindings_successor_key UNIQUE (supersedes_id),
  CONSTRAINT registration_evidence_bindings_supersedes_fkey
    FOREIGN KEY (tenant_id, organization_id, supersedes_id)
    REFERENCES public.registration_evidence_bindings(tenant_id, organization_id, id) ON DELETE NO ACTION,
  CONSTRAINT registration_evidence_bindings_source_check
    CHECK (evidence_source IN ('institution_record', 'uploaded_document', 'placement_dates')),
  CONSTRAINT registration_evidence_bindings_state_check
    CHECK (verification_state IN ('verified', 'pending', 'expired', 'disputed', 'unverified')),
  -- An uploaded certificate or elapsed placement dates never verify an item.
  CONSTRAINT registration_evidence_bindings_self_asserted_check
    CHECK (evidence_source = 'institution_record' OR verification_state <> 'verified'),
  CONSTRAINT registration_evidence_bindings_verified_check
    CHECK (verification_state <> 'verified'
      OR (verified_at IS NOT NULL AND verification_source_ref IS NOT NULL))
);
CREATE INDEX registration_evidence_bindings_item_idx
  ON public.registration_evidence_bindings (tenant_id, organization_id, case_id, checklist_item_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- Immutability: only the named transition columns may change, and only once.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.tertiary_versions_publish_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'tertiary structure versions are immutable'
      USING ERRCODE = '23514';
  END IF;
  IF (to_jsonb(NEW) - 'publication_state' - 'published_at' - 'published_by')
     IS DISTINCT FROM
     (to_jsonb(OLD) - 'publication_state' - 'published_at' - 'published_by')
     OR OLD.publication_state <> 'draft'
     OR NEW.publication_state <> 'published' THEN
    RAISE EXCEPTION 'only draft -> published is allowed on a structure version'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER faculty_versions_immutable
  BEFORE UPDATE OR DELETE ON public.faculty_versions
  FOR EACH ROW EXECUTE FUNCTION public.tertiary_versions_publish_only();
CREATE TRIGGER department_versions_immutable
  BEFORE UPDATE OR DELETE ON public.department_versions
  FOR EACH ROW EXECUTE FUNCTION public.tertiary_versions_publish_only();

-- FR-017: a parent chain that reaches the new row's own stable identity is a
-- cycle. Parent versions are immutable, so checking at insert is sufficient.
CREATE OR REPLACE FUNCTION public.department_versions_cycle_check()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  cycle_found BOOLEAN;
BEGIN
  IF NEW.parent_department_version_id IS NULL THEN
    RETURN NEW;
  END IF;
  WITH RECURSIVE chain(version_id, stable_id, depth) AS (
    SELECT d.id, d.stable_id, 1
      FROM public.department_versions d
     WHERE d.id = NEW.parent_department_version_id
       AND d.tenant_id = NEW.tenant_id
       AND d.organization_id = NEW.organization_id
    UNION ALL
    SELECT p.id, p.stable_id, c.depth + 1
      FROM chain c
      JOIN public.department_versions child ON child.id = c.version_id
      JOIN public.department_versions p
        ON p.id = child.parent_department_version_id
       AND p.tenant_id = NEW.tenant_id
       AND p.organization_id = NEW.organization_id
     WHERE c.depth < 64
  )
  SELECT EXISTS (SELECT 1 FROM chain WHERE chain.stable_id = NEW.stable_id)
    INTO cycle_found;
  IF cycle_found THEN
    RAISE EXCEPTION 'department version parent chain forms a cycle'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER department_versions_no_cycle
  BEFORE INSERT ON public.department_versions
  FOR EACH ROW EXECUTE FUNCTION public.department_versions_cycle_check();

CREATE OR REPLACE FUNCTION public.academic_office_appointments_end_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'office appointments are retained facts'
      USING ERRCODE = '23514';
  END IF;
  IF (to_jsonb(NEW) - 'ended_at' - 'ended_by' - 'end_reason')
     IS DISTINCT FROM (to_jsonb(OLD) - 'ended_at' - 'ended_by' - 'end_reason')
     OR OLD.ended_at IS NOT NULL
     OR NEW.ended_at IS NULL THEN
    RAISE EXCEPTION 'an office appointment may only be ended, once'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER academic_office_appointments_immutable
  BEFORE UPDATE OR DELETE ON public.academic_office_appointments
  FOR EACH ROW EXECUTE FUNCTION public.academic_office_appointments_end_only();

CREATE OR REPLACE FUNCTION public.registration_cases_stale_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'registration preparation cases keep provenance'
      USING ERRCODE = '23514';
  END IF;
  IF (to_jsonb(NEW) - 'state' - 'stale_reason' - 'stale_at')
     IS DISTINCT FROM (to_jsonb(OLD) - 'state' - 'stale_reason' - 'stale_at')
     OR OLD.state <> 'open'
     OR NEW.state <> 'stale' THEN
    RAISE EXCEPTION 'a preparation case may only be marked stale, once'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER registration_preparation_cases_immutable
  BEFORE UPDATE OR DELETE ON public.registration_preparation_cases
  FOR EACH ROW EXECUTE FUNCTION public.registration_cases_stale_only();

CREATE OR REPLACE FUNCTION public.registration_rows_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'registration checklist items and evidence bindings are append-only'
    USING ERRCODE = '23514';
END;
$$;

CREATE TRIGGER registration_checklist_items_append_only
  BEFORE UPDATE OR DELETE ON public.registration_checklist_items
  FOR EACH ROW EXECUTE FUNCTION public.registration_rows_append_only();
CREATE TRIGGER registration_evidence_bindings_append_only
  BEFORE UPDATE OR DELETE ON public.registration_evidence_bindings
  FOR EACH ROW EXECUTE FUNCTION public.registration_rows_append_only();

REVOKE ALL ON FUNCTION public.tertiary_versions_publish_only() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.department_versions_cycle_check() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academic_office_appointments_end_only() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.registration_cases_stale_only() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.registration_rows_append_only() FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- RLS: static, per table. No direct client access of any kind.
-- ---------------------------------------------------------------------------
ALTER TABLE public.faculty_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.department_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_office_appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registration_preparation_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registration_checklist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registration_evidence_bindings ENABLE ROW LEVEL SECURITY;

CREATE POLICY faculty_versions_deny_direct ON public.faculty_versions
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY department_versions_deny_direct ON public.department_versions
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY academic_office_appointments_deny_direct ON public.academic_office_appointments
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY registration_preparation_cases_deny_direct ON public.registration_preparation_cases
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY registration_checklist_items_deny_direct ON public.registration_checklist_items
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY registration_evidence_bindings_deny_direct ON public.registration_evidence_bindings
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON TABLE public.faculty_versions FROM anon, authenticated;
REVOKE ALL ON TABLE public.department_versions FROM anon, authenticated;
REVOKE ALL ON TABLE public.academic_office_appointments FROM anon, authenticated;
REVOKE ALL ON TABLE public.registration_preparation_cases FROM anon, authenticated;
REVOKE ALL ON TABLE public.registration_checklist_items FROM anon, authenticated;
REVOKE ALL ON TABLE public.registration_evidence_bindings FROM anon, authenticated;

GRANT SELECT, INSERT, UPDATE ON TABLE public.faculty_versions TO service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.department_versions TO service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.academic_office_appointments TO service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.registration_preparation_cases TO service_role;
GRANT SELECT, INSERT ON TABLE public.registration_checklist_items TO service_role;
GRANT SELECT, INSERT ON TABLE public.registration_evidence_bindings TO service_role;


-- =====================================================================
-- Section: integrator. Office facts reference an existing staff-to-leaf
-- assignment (g2 table above). Assignments are revoked, never deleted.
-- =====================================================================
ALTER TABLE public.academic_office_appointments
  ADD CONSTRAINT academic_office_appointments_assignment_fkey
  FOREIGN KEY (staff_assignment_id)
  REFERENCES public.staff_leaf_assignments(id) ON DELETE NO ACTION;

COMMIT;
