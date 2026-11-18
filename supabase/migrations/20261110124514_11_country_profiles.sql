-- Feature 11 — Evidenced Country Profiles (FR-004, FR-005, FR-006, FR-009, FR-010; US-11.2).
--
-- Expand step (1) of the feature's migration order: create the platform catalogue,
-- the tenant selection history and the tenant label sets. Nothing here touches
-- students, guardians, public_users or transport_drivers: O-11-1 assigns the
-- full_name expand/contract on those models to features 24, 22, 21 and 38.
--
-- Closed catalogue classes (no tenant_id, CLAUDE.md rule 5):
--   country_profile_versions          PLATFORM_CATALOGUE — read-only to tenants,
--                                      written only by the platform operator
--                                      through the reviewed NestJS operation.
--   country_profile_catalogue_events  PLATFORM_CATALOGUE — append-only publication
--                                      receipt (audit_logs requires a tenant).
-- `ENABLED` is deliberately NOT a catalogue status: activation belongs to the signed
-- release profile (ADR-007), never to this table.
--
-- Backend Prisma connects as service_role and bypasses RLS; every policy below is
-- for non-bypass roles and denies direct access. Tenant isolation on the backend
-- path is the explicit tenant_id + organization_id predicate in the service.
BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Platform catalogue
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.country_profile_versions (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_code          char(2) NOT NULL CHECK (country_code ~ '^[A-Z]{2}$'),
  version               integer NOT NULL CHECK (version >= 1),
  status                text NOT NULL DEFAULT 'PROPOSAL'
                        CHECK (status IN ('PROPOSAL', 'EVIDENCED', 'RETIRED')),
  institution_types     text[] NOT NULL DEFAULT '{}',
  locales               text[] NOT NULL DEFAULT '{}',
  scripts               text[] NOT NULL DEFAULT '{}',
  direction             text NOT NULL DEFAULT 'LTR' CHECK (direction IN ('LTR', 'RTL')),
  timezone_policy       jsonb NOT NULL DEFAULT '{}'::jsonb
                        CHECK (jsonb_typeof(timezone_policy) = 'object'),
  calendar_policy       jsonb NOT NULL DEFAULT '{}'::jsonb
                        CHECK (jsonb_typeof(calendar_policy) = 'object'),
  -- Validated extension: phone/address/name/label rules only
  -- (BP-JSON-EXTENSION-BOUNDARY-AC-001; validator in country-profiles-locale.helper.ts).
  rules                 jsonb NOT NULL CHECK (jsonb_typeof(rules) = 'object'),
  currencies            text[] NOT NULL DEFAULT '{}',
  device_envelope_ref   text,
  -- Per-claim content-addressed evidence refs: {claim: ["<path>@sha256:<hex>", ...]}.
  evidence_refs         jsonb NOT NULL DEFAULT '{}'::jsonb
                        CHECK (jsonb_typeof(evidence_refs) = 'object'),
  created_by_operator   uuid NOT NULL,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  evidenced_at          timestamptz,
  retired_at            timestamptz,
  CONSTRAINT country_profile_versions_code_version_key UNIQUE (country_code, version),
  -- An evidenced or retired version must cite evidence; absent evidence keeps the
  -- dependent claim unavailable (FR-009).
  CONSTRAINT country_profile_versions_evidence_required CHECK (
    status = 'PROPOSAL' OR evidence_refs <> '{}'::jsonb
  ),
  CONSTRAINT country_profile_versions_rules_keys CHECK (
    rules - ARRAY['phone', 'address', 'name', 'label_sets'] = '{}'::jsonb
  )
);

CREATE INDEX IF NOT EXISTS idx_country_profile_versions_status_code
  ON public.country_profile_versions (status, country_code, version);

-- Immutable once EVIDENCED: the only permitted change is the status transition
-- EVIDENCED -> RETIRED (with retired_at). A wrong rule set is corrected by a new
-- version, never by an edit. RETIRED is terminal. No row is ever deleted.
CREATE OR REPLACE FUNCTION public.bp_country_profile_versions_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'country_profile_versions rows are retained as history'
      USING ERRCODE = 'P0001';
  END IF;
  IF NEW.country_code IS DISTINCT FROM OLD.country_code
     OR NEW.version IS DISTINCT FROM OLD.version
     OR NEW.created_by_operator IS DISTINCT FROM OLD.created_by_operator
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'country_profile_versions identity columns are immutable'
      USING ERRCODE = 'P0001';
  END IF;
  IF OLD.status = 'RETIRED' THEN
    RAISE EXCEPTION 'a RETIRED country profile version is terminal'
      USING ERRCODE = 'P0001';
  END IF;
  IF OLD.status = 'EVIDENCED' THEN
    IF NEW.status <> 'RETIRED'
       OR NEW.rules IS DISTINCT FROM OLD.rules
       OR NEW.evidence_refs IS DISTINCT FROM OLD.evidence_refs
       OR NEW.institution_types IS DISTINCT FROM OLD.institution_types
       OR NEW.locales IS DISTINCT FROM OLD.locales
       OR NEW.scripts IS DISTINCT FROM OLD.scripts
       OR NEW.direction IS DISTINCT FROM OLD.direction
       OR NEW.timezone_policy IS DISTINCT FROM OLD.timezone_policy
       OR NEW.calendar_policy IS DISTINCT FROM OLD.calendar_policy
       OR NEW.currencies IS DISTINCT FROM OLD.currencies
       OR NEW.device_envelope_ref IS DISTINCT FROM OLD.device_envelope_ref
       OR NEW.evidenced_at IS DISTINCT FROM OLD.evidenced_at THEN
      RAISE EXCEPTION 'an EVIDENCED country profile version is immutable; publish a new version'
        USING ERRCODE = 'P0001';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS country_profile_versions_immutable ON public.country_profile_versions;
CREATE TRIGGER country_profile_versions_immutable
  BEFORE UPDATE OR DELETE ON public.country_profile_versions
  FOR EACH ROW EXECUTE FUNCTION public.bp_country_profile_versions_guard();

CREATE OR REPLACE FUNCTION public.bp_country_profiles_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION '% is append-only history', TG_TABLE_NAME USING ERRCODE = 'P0001';
END;
$$;

DROP TRIGGER IF EXISTS country_profile_versions_no_truncate ON public.country_profile_versions;
CREATE TRIGGER country_profile_versions_no_truncate
  BEFORE TRUNCATE ON public.country_profile_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_country_profiles_append_only_guard();

ALTER TABLE public.country_profile_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS country_profile_versions_deny_direct ON public.country_profile_versions;
CREATE POLICY country_profile_versions_deny_direct ON public.country_profile_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- Publication receipts for the catalogue (country_profile.version.published).
CREATE TABLE IF NOT EXISTS public.country_profile_catalogue_events (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_code        char(2) NOT NULL,
  version             integer NOT NULL,
  event               text NOT NULL CHECK (event IN (
                        'country_profile.version.proposed',
                        'country_profile.version.published',
                        'country_profile.version.retired')),
  from_status         text CHECK (from_status IN ('PROPOSAL', 'EVIDENCED', 'RETIRED')),
  to_status           text NOT NULL CHECK (to_status IN ('PROPOSAL', 'EVIDENCED', 'RETIRED')),
  actor_user_id       uuid NOT NULL,
  intent_id           uuid NOT NULL,
  evidence_refs       jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT country_profile_catalogue_events_version_fk FOREIGN KEY (country_code, version)
    REFERENCES public.country_profile_versions (country_code, version) ON DELETE RESTRICT,
  CONSTRAINT country_profile_catalogue_events_intent_key UNIQUE (intent_id)
);

CREATE INDEX IF NOT EXISTS idx_country_profile_catalogue_events_version
  ON public.country_profile_catalogue_events (country_code, version, created_at DESC);

DROP TRIGGER IF EXISTS country_profile_catalogue_events_append_only ON public.country_profile_catalogue_events;
CREATE TRIGGER country_profile_catalogue_events_append_only
  BEFORE UPDATE OR DELETE ON public.country_profile_catalogue_events
  FOR EACH ROW EXECUTE FUNCTION public.bp_country_profiles_append_only_guard();

DROP TRIGGER IF EXISTS country_profile_catalogue_events_no_truncate ON public.country_profile_catalogue_events;
CREATE TRIGGER country_profile_catalogue_events_no_truncate
  BEFORE TRUNCATE ON public.country_profile_catalogue_events
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_country_profiles_append_only_guard();

ALTER TABLE public.country_profile_catalogue_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS country_profile_catalogue_events_deny_direct ON public.country_profile_catalogue_events;
CREATE POLICY country_profile_catalogue_events_deny_direct ON public.country_profile_catalogue_events
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- ---------------------------------------------------------------------------
-- 2. Tenant selection history (tenant + leaf school scoped)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tenant_country_profile_selections (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id   uuid NOT NULL,
  country_code      char(2) NOT NULL,
  version           integer NOT NULL,
  effective_from    timestamptz NOT NULL DEFAULT now(),
  selected_by       uuid NOT NULL,
  intent_id         uuid NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tenant_country_profile_selections_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT tenant_country_profile_selections_profile_fk FOREIGN KEY (country_code, version)
    REFERENCES public.country_profile_versions (country_code, version) ON DELETE RESTRICT,
  CONSTRAINT tenant_country_profile_selections_effective_key
    UNIQUE (tenant_id, organization_id, effective_from),
  CONSTRAINT tenant_country_profile_selections_intent_key
    UNIQUE (tenant_id, organization_id, intent_id)
);

CREATE INDEX IF NOT EXISTS idx_tenant_country_profile_selections_current
  ON public.tenant_country_profile_selections (tenant_id, organization_id, effective_from DESC);

-- History retained: a new selection is a new row; rows are never edited or deleted.
DROP TRIGGER IF EXISTS tenant_country_profile_selections_append_only ON public.tenant_country_profile_selections;
CREATE TRIGGER tenant_country_profile_selections_append_only
  BEFORE UPDATE OR DELETE ON public.tenant_country_profile_selections
  FOR EACH ROW EXECUTE FUNCTION public.bp_country_profiles_append_only_guard();

DROP TRIGGER IF EXISTS tenant_country_profile_selections_no_truncate ON public.tenant_country_profile_selections;
CREATE TRIGGER tenant_country_profile_selections_no_truncate
  BEFORE TRUNCATE ON public.tenant_country_profile_selections
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_country_profiles_append_only_guard();

ALTER TABLE public.tenant_country_profile_selections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_country_profile_selections_deny_direct ON public.tenant_country_profile_selections;
CREATE POLICY tenant_country_profile_selections_deny_direct ON public.tenant_country_profile_selections
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- ---------------------------------------------------------------------------
-- 3. Tenant label sets (purpose-bound, versioned)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tenant_label_sets (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id   uuid NOT NULL,
  label_set         text NOT NULL CHECK (label_set IN (
                      'FAMILY_RELATIONSHIP', 'GENDER', 'RELIGION', 'DISABILITY')),
  "values"          jsonb NOT NULL CHECK (
                      jsonb_typeof("values") = 'array' AND jsonb_array_length("values") >= 1),
  purpose_ref       text NOT NULL CHECK (btrim(purpose_ref) <> '' AND char_length(purpose_ref) <= 200),
  version           integer NOT NULL CHECK (version >= 1),
  intent_id         uuid NOT NULL,
  updated_by        uuid NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tenant_label_sets_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT tenant_label_sets_version_key
    UNIQUE (tenant_id, organization_id, label_set, version),
  CONSTRAINT tenant_label_sets_intent_key
    UNIQUE (tenant_id, organization_id, intent_id)
);

CREATE INDEX IF NOT EXISTS idx_tenant_label_sets_current
  ON public.tenant_label_sets (tenant_id, organization_id, label_set, version DESC);

DROP TRIGGER IF EXISTS tenant_label_sets_append_only ON public.tenant_label_sets;
CREATE TRIGGER tenant_label_sets_append_only
  BEFORE UPDATE OR DELETE ON public.tenant_label_sets
  FOR EACH ROW EXECUTE FUNCTION public.bp_country_profiles_append_only_guard();

DROP TRIGGER IF EXISTS tenant_label_sets_no_truncate ON public.tenant_label_sets;
CREATE TRIGGER tenant_label_sets_no_truncate
  BEFORE TRUNCATE ON public.tenant_label_sets
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_country_profiles_append_only_guard();

ALTER TABLE public.tenant_label_sets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_label_sets_deny_direct ON public.tenant_label_sets;
CREATE POLICY tenant_label_sets_deny_direct ON public.tenant_label_sets
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
