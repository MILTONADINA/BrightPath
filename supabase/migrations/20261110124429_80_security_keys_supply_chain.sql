-- Feature 80 (BPB-SECURITY-KEYS-SUPPLY-CHAIN): key versions, two-person rotation
-- requests, secret inventory, release evidence, security exceptions and client claims
-- (FR-003, FR-008, FR-011..FR-013, FR-019, FR-022). Columns mirror the Prisma models of
-- the same names in backend/prisma/schema.prisma. No column holds key material or a
-- secret value: only key ids and 12-hex fingerprint prefixes.
--
-- Closed class: PLATFORM_CONTROL_PLANE (scripts/migration-rls-control-plane-allowlist.json)
-- for encryption_key_versions, key_rotation_requests, secret_inventory, release_evidence
-- and security_exceptions. They describe platform keys and the platform release, hold no
-- tenant data, and are reachable only through platform-operator / release-authority
-- capabilities whose scope the server derives; tenants can neither read nor write them.
-- client_claims is tenant-scoped telemetry (tenant_id and ADR-006 organization_id NOT NULL)
-- and is never joined into an authorization decision.
-- Every table: RLS enabled, deny-direct policy for browser roles, anon/authenticated
-- privileges revoked; only the NestJS backend (service_role, explicit tenant predicates)
-- reaches them. release_evidence is append-only.
BEGIN;

CREATE OR REPLACE FUNCTION public.bp_release_evidence_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'release evidence is append-only (%)', TG_TABLE_NAME
    USING ERRCODE = 'check_violation';
END;
$$;
REVOKE ALL ON FUNCTION public.bp_release_evidence_append_only_guard() FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS public.encryption_key_versions (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purpose            text     NOT NULL,
  key_id             text     NOT NULL,
  state              text     NOT NULL,
  fingerprint_prefix char(12) NOT NULL,
  created_at         timestamptz(6) NOT NULL DEFAULT now(),
  rotated_at         timestamptz(6),
  retire_after       timestamptz(6),
  CONSTRAINT encryption_key_versions_purpose_key_id_key UNIQUE (purpose, key_id),
  CONSTRAINT encryption_key_versions_state_check CHECK (state IN ('ACTIVE', 'DECRYPT_ONLY', 'RETIRED')),
  CONSTRAINT encryption_key_versions_fingerprint_check CHECK (fingerprint_prefix ~ '^[0-9a-f]{12}$')
);
-- FR-003: at most one ACTIVE key version per purpose (rotation demotes, then inserts).
CREATE UNIQUE INDEX IF NOT EXISTS encryption_key_versions_one_active_per_purpose
  ON public.encryption_key_versions (purpose) WHERE state = 'ACTIVE';

CREATE TABLE IF NOT EXISTS public.key_rotation_requests (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  intent_id          uuid     NOT NULL,
  purpose            text     NOT NULL,
  requested_key_id   text     NOT NULL,
  fingerprint_prefix char(12) NOT NULL,
  status             text     NOT NULL,
  requested_by       uuid     NOT NULL,
  requested_at       timestamptz(6) NOT NULL DEFAULT now(),
  approved_by        uuid,
  approved_at        timestamptz(6),
  CONSTRAINT key_rotation_requests_purpose_key_key UNIQUE (purpose, requested_key_id),
  CONSTRAINT key_rotation_requests_intent_key UNIQUE (intent_id),
  CONSTRAINT key_rotation_requests_status_check CHECK (status IN ('PENDING_APPROVAL', 'APPLIED', 'EXPIRED')),
  CONSTRAINT key_rotation_requests_fingerprint_check CHECK (fingerprint_prefix ~ '^[0-9a-f]{12}$'),
  -- Two-person rule: an approval is recorded with its approver, who is never the requester.
  CONSTRAINT key_rotation_requests_two_person_check
    CHECK (approved_by IS NULL OR approved_by <> requested_by),
  CONSTRAINT key_rotation_requests_applied_check
    CHECK (status <> 'APPLIED' OR (approved_by IS NOT NULL AND approved_at IS NOT NULL))
);

CREATE TABLE IF NOT EXISTS public.secret_inventory (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name                 text   NOT NULL,
  purpose              text   NOT NULL,
  environment          text   NOT NULL,
  owner                text   NOT NULL,
  consumers            text[] NOT NULL DEFAULT '{}',
  store                text   NOT NULL,
  custody_class        text   NOT NULL,
  rotation_procedure   text   NOT NULL,
  revocation_procedure text   NOT NULL,
  break_glass          text   NOT NULL,
  compromise_recovery  text   NOT NULL,
  rotation_limit_days  integer CHECK (rotation_limit_days IS NULL OR rotation_limit_days > 0),
  last_rotated_at      timestamptz(6),
  fingerprint_prefix   char(12),
  updated_at           timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT secret_inventory_name_environment_key UNIQUE (name, environment),
  CONSTRAINT secret_inventory_fingerprint_check
    CHECK (fingerprint_prefix IS NULL OR fingerprint_prefix ~ '^[0-9a-f]{12}$')
);

CREATE TABLE IF NOT EXISTS public.release_evidence (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  artifact_digest  char(64) NOT NULL,
  surface          text     NOT NULL,
  tree_hash        char(40) NOT NULL,
  catalogue_digest char(64) NOT NULL,
  kind             text     NOT NULL,
  result           text     NOT NULL,
  population_count integer  NOT NULL CHECK (population_count >= 0),
  detail           jsonb,
  captured_at      timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT release_evidence_kind_check CHECK (kind IN ('SCAN', 'PROVENANCE', 'HEADERS', 'SBOM', 'DEPLOYMENT')),
  CONSTRAINT release_evidence_result_check CHECK (result IN ('PASS', 'FAIL'))
);
CREATE INDEX IF NOT EXISTS release_evidence_surface_captured_idx
  ON public.release_evidence (surface, captured_at DESC);
CREATE INDEX IF NOT EXISTS release_evidence_artifact_idx
  ON public.release_evidence (artifact_digest);

CREATE TABLE IF NOT EXISTS public.security_exceptions (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  finding_id   text NOT NULL,
  owner        text NOT NULL,
  compensation text NOT NULL,
  expires_at   timestamptz(6) NOT NULL,
  created_at   timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT security_exceptions_finding_key UNIQUE (finding_id)
);

CREATE TABLE IF NOT EXISTS public.client_claims (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL,
  organization_id uuid NOT NULL,
  device_ref      text NOT NULL,
  claim_kind      text NOT NULL,
  value           text NOT NULL,
  received_at     timestamptz(6) NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS client_claims_scope_received_idx
  ON public.client_claims (tenant_id, organization_id, received_at DESC);

ALTER TABLE public.encryption_key_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.key_rotation_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.secret_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.release_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_exceptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_claims ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS encryption_key_versions_deny_direct ON public.encryption_key_versions;
CREATE POLICY encryption_key_versions_deny_direct ON public.encryption_key_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS key_rotation_requests_deny_direct ON public.key_rotation_requests;
CREATE POLICY key_rotation_requests_deny_direct ON public.key_rotation_requests
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS secret_inventory_deny_direct ON public.secret_inventory;
CREATE POLICY secret_inventory_deny_direct ON public.secret_inventory
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS release_evidence_deny_direct ON public.release_evidence;
CREATE POLICY release_evidence_deny_direct ON public.release_evidence
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS security_exceptions_deny_direct ON public.security_exceptions;
CREATE POLICY security_exceptions_deny_direct ON public.security_exceptions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS client_claims_deny_direct ON public.client_claims;
CREATE POLICY client_claims_deny_direct ON public.client_claims
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP TRIGGER IF EXISTS release_evidence_append_only ON public.release_evidence;
CREATE TRIGGER release_evidence_append_only
  BEFORE UPDATE OR DELETE ON public.release_evidence
  FOR EACH ROW EXECUTE FUNCTION public.bp_release_evidence_append_only_guard();

DROP TRIGGER IF EXISTS release_evidence_no_truncate ON public.release_evidence;
CREATE TRIGGER release_evidence_no_truncate
  BEFORE TRUNCATE ON public.release_evidence
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_release_evidence_append_only_guard();

REVOKE ALL ON TABLE public.encryption_key_versions FROM anon, authenticated;
REVOKE ALL ON TABLE public.key_rotation_requests FROM anon, authenticated;
REVOKE ALL ON TABLE public.secret_inventory FROM anon, authenticated;
REVOKE ALL ON TABLE public.release_evidence FROM anon, authenticated;
REVOKE ALL ON TABLE public.security_exceptions FROM anon, authenticated;
REVOKE ALL ON TABLE public.client_claims FROM anon, authenticated;

COMMIT;
