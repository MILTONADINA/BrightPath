-- Feature 24 (BPA-LOCALE-POLICY): locale and jurisdiction policy.
-- BP-ACADEMIC-LEVEL-001, BP-ACADEMIC-SUBJECT-001, BP-RIGHTS-INTAKE-001,
-- BP-RIGHTS-ERASE-001; FR-009..FR-015 (features/feature-24-locale-policy.md).
--
-- Expand-only: new, empty tables. Every tenant-scoped table carries tenant_id
-- and the ADR-006 leaf organization_id with a composite same-scope foreign key.
-- institution_schema_variants is a closed catalogue class with no tenant_id:
-- server-derived, read only by the backend, written only by migration/ops after
-- an admission decision. RLS is enabled on every table with a static deny-direct
-- policy for client roles; the backend (service_role) predicates tenant and
-- school explicitly. Rights tables ship dark (LB-08-RIGHTS-MANUAL).
--
-- No legal value (deadline, retention period, breach clock) is defined here:
-- jurisdiction_profiles holds references into the counsel-approved matrix.
-- Rollback: the tables are new and unreferenced by existing tables; drop them in
-- reverse order.

BEGIN;

-- ---------------------------------------------------------------------------
-- Closed catalogue: schema variants (FR-009)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.institution_schema_variants (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind                 text NOT NULL CHECK (kind IN ('curriculum', 'calendar', 'accreditor')),
  code                 varchar(50) NOT NULL,
  name                 varchar(255) NOT NULL,
  version              varchar(50) NOT NULL,
  institution_types    text[] NOT NULL CHECK (cardinality(institution_types) >= 1),
  status               text NOT NULL DEFAULT 'unavailable' CHECK (status IN ('admitted', 'unavailable')),
  admitted_by_decision text,
  created_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT institution_schema_variants_kind_code_version_key UNIQUE (kind, code, version),
  CONSTRAINT institution_schema_variants_admission_check
    CHECK (status = 'unavailable' OR length(btrim(coalesce(admitted_by_decision, ''))) > 0)
);

-- ---------------------------------------------------------------------------
-- Level structures (BP-ACADEMIC-LEVEL-001)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.academic_level_structures (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id   uuid NOT NULL,
  institution_type  varchar(50) NOT NULL,
  schema_variant_id uuid NOT NULL REFERENCES public.institution_schema_variants(id) ON DELETE RESTRICT,
  version_no        integer NOT NULL CHECK (version_no >= 1),
  status            text NOT NULL CHECK (status IN ('current', 'superseded')),
  effective_from    date NOT NULL,
  effective_to      date,
  prior_version_id  uuid,
  created_by        uuid NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT academic_level_structures_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT academic_level_structures_version_key UNIQUE (tenant_id, organization_id, version_no),
  CONSTRAINT academic_level_structures_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT academic_level_structures_prior_fk FOREIGN KEY (tenant_id, organization_id, prior_version_id)
    REFERENCES public.academic_level_structures (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT academic_level_structures_window_check
    CHECK (effective_to IS NULL OR effective_to > effective_from)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_academic_level_structures_one_current
  ON public.academic_level_structures (tenant_id, organization_id) WHERE status = 'current';
CREATE INDEX IF NOT EXISTS idx_academic_level_structures_scope
  ON public.academic_level_structures (tenant_id, organization_id);

CREATE TABLE IF NOT EXISTS public.academic_levels (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  structure_id    uuid NOT NULL,
  code            varchar(20) NOT NULL CHECK (length(btrim(code)) > 0),
  name            varchar(100) NOT NULL CHECK (length(btrim(name)) > 0),
  ordinal         integer NOT NULL CHECK (ordinal BETWEEN 1 AND 1000),
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT academic_levels_structure_fk FOREIGN KEY (tenant_id, organization_id, structure_id)
    REFERENCES public.academic_level_structures (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT academic_levels_structure_code_key UNIQUE (structure_id, code),
  CONSTRAINT academic_levels_structure_ordinal_key UNIQUE (structure_id, ordinal)
);
CREATE INDEX IF NOT EXISTS idx_academic_levels_scope
  ON public.academic_levels (tenant_id, organization_id);

-- A superseded structure is immutable; the only change to a current one is
-- closing it (status -> superseded, effective_to set). Levels never change.
CREATE OR REPLACE FUNCTION public.bp_locale_level_structure_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' OR TG_OP = 'TRUNCATE' THEN
    RAISE EXCEPTION 'locale.level_structure_immutable' USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.status = 'current' AND NEW.status = 'superseded' AND OLD.effective_to IS NULL
     AND NEW.effective_to IS NOT NULL
     AND (to_jsonb(NEW) - 'status' - 'effective_to') = (to_jsonb(OLD) - 'status' - 'effective_to') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'locale.level_structure_immutable' USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS trg_locale_level_structure_guard ON public.academic_level_structures;
CREATE TRIGGER trg_locale_level_structure_guard
  BEFORE UPDATE OR DELETE ON public.academic_level_structures
  FOR EACH ROW EXECUTE FUNCTION public.bp_locale_level_structure_guard();

CREATE OR REPLACE FUNCTION public.bp_locale_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'locale.append_only' USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS trg_locale_levels_append_only ON public.academic_levels;
CREATE TRIGGER trg_locale_levels_append_only
  BEFORE UPDATE OR DELETE ON public.academic_levels
  FOR EACH ROW EXECUTE FUNCTION public.bp_locale_append_only_guard();

-- ---------------------------------------------------------------------------
-- Subject versions (BP-ACADEMIC-SUBJECT-001)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.academic_subject_versions (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL,
  subject_key        uuid NOT NULL DEFAULT gen_random_uuid(),
  code               varchar(50) NOT NULL CHECK (length(btrim(code)) > 0),
  code_normalized    varchar(50) NOT NULL CHECK (length(code_normalized) > 0),
  name               varchar(255) NOT NULL CHECK (length(btrim(name)) > 0),
  name_normalized    varchar(255) NOT NULL CHECK (length(name_normalized) > 0),
  curriculum_version varchar(50) NOT NULL CHECK (length(btrim(curriculum_version)) > 0),
  schema_variant_id  uuid NOT NULL REFERENCES public.institution_schema_variants(id) ON DELETE RESTRICT,
  status             text NOT NULL CHECK (status IN ('active', 'superseded', 'archived')),
  version_no         integer NOT NULL CHECK (version_no >= 1),
  prior_version_id   uuid REFERENCES public.academic_subject_versions(id) ON DELETE RESTRICT,
  created_by         uuid NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT academic_subject_versions_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT academic_subject_versions_version_key
    UNIQUE (tenant_id, organization_id, subject_key, version_no)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_academic_subject_versions_active_code
  ON public.academic_subject_versions (tenant_id, organization_id, code_normalized)
  WHERE status = 'active';
CREATE UNIQUE INDEX IF NOT EXISTS uq_academic_subject_versions_active_name
  ON public.academic_subject_versions (tenant_id, organization_id, name_normalized)
  WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_academic_subject_versions_scope
  ON public.academic_subject_versions (tenant_id, organization_id, status);

-- Only active -> superseded or active -> archived, status only. Never deleted.
CREATE OR REPLACE FUNCTION public.bp_locale_subject_version_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' OR TG_OP = 'TRUNCATE' THEN
    RAISE EXCEPTION 'locale.subject_version_immutable' USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.status = 'active' AND NEW.status IN ('superseded', 'archived')
     AND (to_jsonb(NEW) - 'status') = (to_jsonb(OLD) - 'status') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'locale.subject_version_immutable' USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS trg_locale_subject_version_guard ON public.academic_subject_versions;
CREATE TRIGGER trg_locale_subject_version_guard
  BEFORE UPDATE OR DELETE ON public.academic_subject_versions
  FOR EACH ROW EXECUTE FUNCTION public.bp_locale_subject_version_guard();

-- ---------------------------------------------------------------------------
-- Jurisdiction profiles (FR-010): matrix references only
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.jurisdiction_profiles (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                  uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  country_code               varchar(2) NOT NULL CHECK (country_code ~ '^[A-Z]{2}$'),
  matrix_version             varchar(50) NOT NULL,
  rights_deadline_policy_ref varchar(200) NOT NULL,
  retention_policy_ref       varchar(200) NOT NULL,
  approved_by_decision       text,
  created_at                 timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT jurisdiction_profiles_tenant_matrix_key UNIQUE (tenant_id, matrix_version)
);

-- ---------------------------------------------------------------------------
-- Intent store (FR-003): ZERO_OR_ONE per operation and intent
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.locale_policy_effect_intents (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  operation       text NOT NULL,
  intent_id       varchar(128) NOT NULL,
  effect_digest   varchar(64) NOT NULL,
  response        jsonb NOT NULL,
  actor_id        uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT locale_policy_effect_intents_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT locale_policy_effect_intents_key UNIQUE (tenant_id, organization_id, operation, intent_id)
);

-- ---------------------------------------------------------------------------
-- Rights cases (BP-RIGHTS-INTAKE-001)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.privacy_rights_cases (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id        uuid NOT NULL,
  subject_ref            uuid,
  right_kind             text NOT NULL CHECK (right_kind IN ('access', 'correction', 'restriction', 'erasure')),
  logical_request_digest varchar(64) NOT NULL,
  clock_origin           timestamptz NOT NULL,
  matrix_version         varchar(50),
  deadline_policy_ref    varchar(200),
  any_verified           boolean NOT NULL DEFAULT false,
  state                  text NOT NULL CHECK (state IN (
    'jurisdiction_pending', 'subject_unresolved', 'awaiting_verification', 'open',
    'erasure_planned', 'erasure_in_progress', 'completed', 'lawfully_denied')),
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT privacy_rights_cases_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT privacy_rights_cases_digest_key UNIQUE (tenant_id, logical_request_digest),
  CONSTRAINT privacy_rights_cases_scope_key UNIQUE (tenant_id, organization_id, id)
);
CREATE INDEX IF NOT EXISTS idx_privacy_rights_cases_scope
  ON public.privacy_rights_cases (tenant_id, organization_id);

CREATE TABLE IF NOT EXISTS public.privacy_rights_case_requests (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id        uuid NOT NULL,
  case_id                uuid NOT NULL,
  requester_id           uuid NOT NULL,
  requester_kind         text NOT NULL CHECK (requester_kind IN ('subject', 'guardian', 'agent', 'school_privacy_contact')),
  channel                text NOT NULL CHECK (channel IN ('portal', 'school_assisted')),
  authority_state        text NOT NULL CHECK (authority_state IN ('verified', 'unverified', 'denied')),
  authority_evidence_ref varchar(200),
  created_at             timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT privacy_rights_case_requests_case_fk FOREIGN KEY (tenant_id, organization_id, case_id)
    REFERENCES public.privacy_rights_cases (tenant_id, organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_privacy_rights_case_requests_case
  ON public.privacy_rights_case_requests (tenant_id, organization_id, case_id);

-- ---------------------------------------------------------------------------
-- Erasure plans, work items, holds, correction facts (BP-RIGHTS-ERASE-001)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.privacy_erasure_plans (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  case_id         uuid NOT NULL UNIQUE,
  approved_by     uuid NOT NULL,
  approved_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT privacy_erasure_plans_case_fk FOREIGN KEY (tenant_id, organization_id, case_id)
    REFERENCES public.privacy_rights_cases (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT privacy_erasure_plans_scope_key UNIQUE (tenant_id, organization_id, id)
);
CREATE INDEX IF NOT EXISTS idx_privacy_erasure_plans_scope
  ON public.privacy_erasure_plans (tenant_id, organization_id);

CREATE TABLE IF NOT EXISTS public.privacy_legal_holds (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  subject_ref     uuid NOT NULL,
  ground          varchar(200) NOT NULL CHECK (length(btrim(ground)) > 0),
  authority       varchar(200) NOT NULL CHECK (length(btrim(authority)) > 0),
  expires_at      timestamptz,
  released_at     timestamptz,
  created_by      uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT privacy_legal_holds_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_privacy_legal_holds_subject
  ON public.privacy_legal_holds (tenant_id, organization_id, subject_ref);

-- A hold is append-only history: the one permitted change is recording its
-- release once. It is never deleted.
CREATE OR REPLACE FUNCTION public.bp_locale_legal_hold_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' OR TG_OP = 'TRUNCATE' THEN
    RAISE EXCEPTION 'locale.legal_hold_append_only' USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.released_at IS NULL AND NEW.released_at IS NOT NULL
     AND (to_jsonb(NEW) - 'released_at') = (to_jsonb(OLD) - 'released_at') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'locale.legal_hold_append_only' USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS trg_locale_legal_hold_guard ON public.privacy_legal_holds;
CREATE TRIGGER trg_locale_legal_hold_guard
  BEFORE UPDATE OR DELETE ON public.privacy_legal_holds
  FOR EACH ROW EXECUTE FUNCTION public.bp_locale_legal_hold_guard();

CREATE TABLE IF NOT EXISTS public.privacy_erasure_work_items (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL,
  case_id          uuid NOT NULL,
  plan_id          uuid NOT NULL,
  copy_kind        text NOT NULL CHECK (copy_kind IN ('primary', 'search', 'cache', 'device', 'provider', 'backup', 'tombstone')),
  copy_ref         varchar(100) NOT NULL,
  state            text NOT NULL CHECK (state IN ('pending', 'completed', 'failed', 'lawfully_excepted')),
  hold_id          uuid REFERENCES public.privacy_legal_holds(id) ON DELETE RESTRICT,
  exception_ground varchar(250),
  failure_class    varchar(100),
  attempts         integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT privacy_erasure_work_items_case_fk FOREIGN KEY (tenant_id, organization_id, case_id)
    REFERENCES public.privacy_rights_cases (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT privacy_erasure_work_items_plan_fk FOREIGN KEY (tenant_id, organization_id, plan_id)
    REFERENCES public.privacy_erasure_plans (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT privacy_erasure_work_items_copy_key UNIQUE (plan_id, copy_kind, copy_ref),
  -- SC-004: a lawful exception always cites its ground.
  CONSTRAINT privacy_erasure_work_items_exception_ground_check
    CHECK (state <> 'lawfully_excepted' OR length(btrim(coalesce(exception_ground, ''))) > 0)
);
CREATE INDEX IF NOT EXISTS idx_privacy_erasure_work_items_case
  ON public.privacy_erasure_work_items (tenant_id, organization_id, case_id);

CREATE TABLE IF NOT EXISTS public.privacy_correction_facts (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  case_id         uuid NOT NULL,
  work_item_id    uuid REFERENCES public.privacy_erasure_work_items(id) ON DELETE RESTRICT,
  fact_kind       text NOT NULL CHECK (fact_kind IN ('erasure_restriction', 'linked_correction')),
  record_class    varchar(100) NOT NULL,
  created_by      uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT privacy_correction_facts_case_fk FOREIGN KEY (tenant_id, organization_id, case_id)
    REFERENCES public.privacy_rights_cases (tenant_id, organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_privacy_correction_facts_case
  ON public.privacy_correction_facts (tenant_id, organization_id, case_id);

DROP TRIGGER IF EXISTS trg_locale_correction_facts_append_only ON public.privacy_correction_facts;
CREATE TRIGGER trg_locale_correction_facts_append_only
  BEFORE UPDATE OR DELETE ON public.privacy_correction_facts
  FOR EACH ROW EXECUTE FUNCTION public.bp_locale_append_only_guard();

DROP TRIGGER IF EXISTS trg_locale_case_requests_append_only ON public.privacy_rights_case_requests;
CREATE TRIGGER trg_locale_case_requests_append_only
  BEFORE UPDATE OR DELETE ON public.privacy_rights_case_requests
  FOR EACH ROW EXECUTE FUNCTION public.bp_locale_append_only_guard();

-- ---------------------------------------------------------------------------
-- RLS: enabled on every table, static deny-direct policy for client roles.
-- ---------------------------------------------------------------------------

ALTER TABLE public.institution_schema_variants ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS institution_schema_variants_deny_direct ON public.institution_schema_variants;
CREATE POLICY institution_schema_variants_deny_direct ON public.institution_schema_variants
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.institution_schema_variants FROM anon, authenticated;

ALTER TABLE public.academic_level_structures ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS academic_level_structures_deny_direct ON public.academic_level_structures;
CREATE POLICY academic_level_structures_deny_direct ON public.academic_level_structures
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.academic_level_structures FROM anon, authenticated;

ALTER TABLE public.academic_levels ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS academic_levels_deny_direct ON public.academic_levels;
CREATE POLICY academic_levels_deny_direct ON public.academic_levels
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.academic_levels FROM anon, authenticated;

ALTER TABLE public.academic_subject_versions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS academic_subject_versions_deny_direct ON public.academic_subject_versions;
CREATE POLICY academic_subject_versions_deny_direct ON public.academic_subject_versions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.academic_subject_versions FROM anon, authenticated;

ALTER TABLE public.jurisdiction_profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS jurisdiction_profiles_deny_direct ON public.jurisdiction_profiles;
CREATE POLICY jurisdiction_profiles_deny_direct ON public.jurisdiction_profiles
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.jurisdiction_profiles FROM anon, authenticated;

ALTER TABLE public.locale_policy_effect_intents ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS locale_policy_effect_intents_deny_direct ON public.locale_policy_effect_intents;
CREATE POLICY locale_policy_effect_intents_deny_direct ON public.locale_policy_effect_intents
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.locale_policy_effect_intents FROM anon, authenticated;

ALTER TABLE public.privacy_rights_cases ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS privacy_rights_cases_deny_direct ON public.privacy_rights_cases;
CREATE POLICY privacy_rights_cases_deny_direct ON public.privacy_rights_cases
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.privacy_rights_cases FROM anon, authenticated;

ALTER TABLE public.privacy_rights_case_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS privacy_rights_case_requests_deny_direct ON public.privacy_rights_case_requests;
CREATE POLICY privacy_rights_case_requests_deny_direct ON public.privacy_rights_case_requests
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.privacy_rights_case_requests FROM anon, authenticated;

ALTER TABLE public.privacy_erasure_plans ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS privacy_erasure_plans_deny_direct ON public.privacy_erasure_plans;
CREATE POLICY privacy_erasure_plans_deny_direct ON public.privacy_erasure_plans
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.privacy_erasure_plans FROM anon, authenticated;

ALTER TABLE public.privacy_erasure_work_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS privacy_erasure_work_items_deny_direct ON public.privacy_erasure_work_items;
CREATE POLICY privacy_erasure_work_items_deny_direct ON public.privacy_erasure_work_items
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.privacy_erasure_work_items FROM anon, authenticated;

ALTER TABLE public.privacy_legal_holds ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS privacy_legal_holds_deny_direct ON public.privacy_legal_holds;
CREATE POLICY privacy_legal_holds_deny_direct ON public.privacy_legal_holds
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.privacy_legal_holds FROM anon, authenticated;

ALTER TABLE public.privacy_correction_facts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS privacy_correction_facts_deny_direct ON public.privacy_correction_facts;
CREATE POLICY privacy_correction_facts_deny_direct ON public.privacy_correction_facts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.privacy_correction_facts FROM anon, authenticated;

COMMIT;
