-- Feature 83 round migration: two additive parts in one transaction.
--
-- Part 1 of 2.
-- Feature 83: specific, versioned, authorised consent grants
-- (FR-007 / FR-008 / US-83.5, BP-BLUEPRINT-0434-CONSENT-001).
--
-- Additive only. One row is one grant for one exact purpose, field set and
-- audience under one notice version, given by one authority (the subject, or
-- a representative of a student subject) with the age basis resolved by the
-- server at grant time. Grants are never rewritten except to record a
-- withdrawal or a supersession; a re-grant inserts a new row.
--
-- Tenant-scoped (tenant_id NOT NULL) and school-scoped (organization_id NOT
-- NULL). RLS is enabled and no client role may read or write directly: the
-- backend (service_role) is the only writer and it predicates tenant and
-- school explicitly.
--
-- Part 2 of 2.
-- Feature 83 FR-015 / US-83.8 (BP-RIGHTS-ACCESS-001): access/portability
-- export manifest and single-use export capabilities.
--
-- Additive only. Both tables are tenant-scoped (tenant_id NOT NULL) and carry
-- the school leaf (organization_id, copied from the case). RLS is enabled and
-- no client role may read or write directly: the backend (service_role) is
-- the only writer and it predicates tenant and school explicitly.
-- The exported records are NOT stored here: only a manifest (digest, counts,
-- withheld list with basis, copy states) and an opaque artifact reference
-- that is NULL while byte storage is disabled. Only the SHA-256 digest of a
-- capability token is stored, never the bearer. No lifetime default is
-- stored: the lifetime comes from the export lane (BPB-API-COHORT-EXPORT).

BEGIN;

-- ===== Part 1: consent_scope_grants =====

CREATE TABLE IF NOT EXISTS public.consent_scope_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL,
  subject_kind varchar(10) NOT NULL
    CHECK (subject_kind IN ('USER','STUDENT')),
  subject_ref uuid NOT NULL,
  grantor_ref uuid NOT NULL,
  authority varchar(20) NOT NULL
    CHECK (authority IN ('SUBJECT','REPRESENTATIVE')),
  age_basis varchar(10) NOT NULL
    CHECK (age_basis IN ('ADULT','MINOR','UNKNOWN')),
  age_policy_version varchar(100) NOT NULL,
  purpose varchar(100) NOT NULL,
  fields varchar(100)[] NOT NULL CHECK (cardinality(fields) > 0),
  audience varchar(100) NOT NULL,
  notice_version varchar(100) NOT NULL,
  granted_at timestamptz(6) NOT NULL DEFAULT now(),
  withdrawn_at timestamptz(6) NULL,
  withdrawn_by uuid NULL,
  superseded_by uuid NULL,
  version integer NOT NULL DEFAULT 1,
  intent_id uuid NOT NULL,
  withdraw_intent_id uuid NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT uq_consent_scope_grants_tenant_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT uq_consent_scope_grants_tenant_withdraw_intent
    UNIQUE (tenant_id, withdraw_intent_id),
  -- A subject's own grant: the grantor is the subject and the subject is a user.
  CONSTRAINT ck_consent_scope_grants_subject_authority
    CHECK (authority <> 'SUBJECT'
           OR (grantor_ref = subject_ref AND subject_kind = 'USER')),
  -- A representative grant is only for a student subject, never self.
  CONSTRAINT ck_consent_scope_grants_representative_authority
    CHECK (authority <> 'REPRESENTATIVE'
           OR (grantor_ref <> subject_ref AND subject_kind = 'STUDENT')),
  -- UNKNOWN is never treated as adult; a minor needs a representative.
  CONSTRAINT ck_consent_scope_grants_age_basis_known
    CHECK (age_basis <> 'UNKNOWN'),
  CONSTRAINT ck_consent_scope_grants_minor_representative
    CHECK (age_basis <> 'MINOR' OR authority = 'REPRESENTATIVE'),
  CONSTRAINT ck_consent_scope_grants_withdraw_after_grant
    CHECK (withdrawn_at IS NULL OR withdrawn_at >= granted_at),
  CONSTRAINT ck_consent_scope_grants_withdraw_actor
    CHECK ((withdrawn_at IS NULL) = (withdrawn_by IS NULL))
);

-- At most one active grant per subject, purpose and audience.
CREATE UNIQUE INDEX IF NOT EXISTS uq_consent_scope_grants_active
  ON public.consent_scope_grants
     (tenant_id, subject_kind, subject_ref, purpose, audience)
  WHERE withdrawn_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_consent_scope_grants_subject_latest
  ON public.consent_scope_grants
     (tenant_id, organization_id, subject_kind, subject_ref, purpose, audience,
      granted_at DESC);

-- RLS on, deny every direct client path (static statements, no loops).
ALTER TABLE public.consent_scope_grants ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS consent_scope_grants_deny_direct ON public.consent_scope_grants;
CREATE POLICY consent_scope_grants_deny_direct ON public.consent_scope_grants
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.consent_scope_grants FROM anon, authenticated;

-- ===== Part 2: rights_access_exports, rights_export_capabilities =====

CREATE TABLE IF NOT EXISTS public.rights_access_exports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NULL,
  case_id uuid NOT NULL,
  subject_ref uuid NOT NULL,
  digest char(64) NOT NULL,
  record_count integer NOT NULL CHECK (record_count >= 0),
  redacted_third_party_fields integer NOT NULL CHECK (redacted_third_party_fields >= 0),
  withheld jsonb NOT NULL DEFAULT '[]'::jsonb,
  copies jsonb NOT NULL DEFAULT '[]'::jsonb,
  appeal_path text NOT NULL CHECK (length(btrim(appeal_path)) > 0),
  artifact_ref varchar(500) NULL,
  intent_id uuid NOT NULL,
  created_by uuid NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT uq_rights_access_exports_id_tenant UNIQUE (id, tenant_id),
  CONSTRAINT uq_rights_access_exports_tenant_case UNIQUE (tenant_id, case_id),
  CONSTRAINT uq_rights_access_exports_tenant_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT fk_rights_access_exports_case FOREIGN KEY (case_id, tenant_id)
    REFERENCES public.rights_cases (id, tenant_id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_rights_access_exports_scope_created
  ON public.rights_access_exports (tenant_id, organization_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.rights_export_capabilities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NULL,
  case_id uuid NOT NULL,
  export_id uuid NOT NULL,
  requester_ref uuid NOT NULL,
  token_digest char(64) NOT NULL,
  issued_at timestamptz(6) NOT NULL DEFAULT now(),
  expires_at timestamptz(6) NOT NULL,
  consumed_at timestamptz(6) NULL,
  revoked_at timestamptz(6) NULL,
  intent_id uuid NOT NULL,
  issued_by uuid NOT NULL,
  CONSTRAINT uq_rights_export_capabilities_token UNIQUE (token_digest),
  CONSTRAINT uq_rights_export_capabilities_tenant_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT fk_rights_export_capabilities_case FOREIGN KEY (case_id, tenant_id)
    REFERENCES public.rights_cases (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT fk_rights_export_capabilities_export FOREIGN KEY (export_id, tenant_id)
    REFERENCES public.rights_access_exports (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT ck_rights_export_capabilities_expiry CHECK (expires_at > issued_at),
  CONSTRAINT ck_rights_export_capabilities_consumed_window
    CHECK (consumed_at IS NULL OR (consumed_at >= issued_at AND consumed_at < expires_at))
);
CREATE INDEX IF NOT EXISTS idx_rights_export_capabilities_tenant_case
  ON public.rights_export_capabilities (tenant_id, case_id);
-- At most one active (unconsumed, unrevoked) capability per case.
CREATE UNIQUE INDEX IF NOT EXISTS uq_rights_export_capabilities_one_active
  ON public.rights_export_capabilities (tenant_id, case_id)
  WHERE consumed_at IS NULL AND revoked_at IS NULL;

-- The export manifest is append-only; a capability row is never deleted.
-- public.f83_refuse_append_only_change() comes from
-- 20261110185323_83_privacy_rights_cases.sql.
DROP TRIGGER IF EXISTS trg_rights_access_exports_append_only ON public.rights_access_exports;
CREATE TRIGGER trg_rights_access_exports_append_only
  BEFORE UPDATE OR DELETE ON public.rights_access_exports
  FOR EACH ROW EXECUTE FUNCTION public.f83_refuse_append_only_change();

DROP TRIGGER IF EXISTS trg_rights_export_capabilities_no_delete ON public.rights_export_capabilities;
CREATE TRIGGER trg_rights_export_capabilities_no_delete
  BEFORE DELETE ON public.rights_export_capabilities
  FOR EACH ROW EXECUTE FUNCTION public.f83_refuse_append_only_change();

-- RLS on, deny every direct client path (static statements, no loops).
ALTER TABLE public.rights_access_exports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rights_export_capabilities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rights_access_exports_deny_direct ON public.rights_access_exports;
CREATE POLICY rights_access_exports_deny_direct ON public.rights_access_exports
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS rights_export_capabilities_deny_direct ON public.rights_export_capabilities;
CREATE POLICY rights_export_capabilities_deny_direct ON public.rights_export_capabilities
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.rights_access_exports FROM anon, authenticated;
REVOKE ALL ON public.rights_export_capabilities FROM anon, authenticated;

COMMIT;
