-- Feature 73 (BPB-PROVIDER-CUSTODY): delegated-OAuth start records, provider-operation
-- decisions, OAuth custody columns on integration_settings and the file lifecycle
-- columns on file_records (FR-001..FR-003, FR-008, FR-009, FR-013..FR-021).
-- Columns mirror backend/prisma/schema.prisma (integration_oauth_starts,
-- integration_provider_decisions, integration_settings, file_records).
--
-- integration_oauth_starts is tenant-scoped (tenant_id NOT NULL; organization_id is the
-- ADR-006 leaf school, NULL only for a tenant-level integration and never a wildcard).
-- Only hashes of state, redirect and browser binding are stored; the PKCE verifier and
-- nonce are references to encrypted material. Consume is one conditional update.
--
-- integration_provider_decisions is tenant-scoped; tenant_id NULL is the declared
-- PLATFORM catalogue class: a platform-level provider/product/version decision whose
-- scope the server derives, written only by the platform operator and never editable by
-- a tenant. Revalidation supersedes; invalidation never edits a binding.
--
-- Every new table: RLS enabled, deny-direct policy for browser roles and anon/
-- authenticated privileges revoked; only the NestJS backend (service_role, explicit tenant
-- predicates) reaches them. file_records.lifecycle_state is owned by feature 54
-- (20261110124401) and is not touched here.
BEGIN;

CREATE TABLE IF NOT EXISTS public.integration_oauth_starts (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            uuid NOT NULL,
  organization_id      uuid,
  principal_id         uuid NOT NULL,
  provider             text NOT NULL,
  purpose              text NOT NULL,
  account_ref          text NOT NULL,
  decision_id          uuid,
  redirect_hash        text NOT NULL,
  state_hash           text NOT NULL,
  pkce_ref             text NOT NULL,
  nonce_ref            text,
  browser_binding_hash text NOT NULL,
  expires_at           timestamptz(6) NOT NULL,
  consumed_at          timestamptz(6),
  created_at           timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT integration_oauth_starts_state_hash_uniq UNIQUE (state_hash),
  CONSTRAINT integration_oauth_starts_ttl_check CHECK (expires_at > created_at)
);
CREATE INDEX IF NOT EXISTS idx_integration_oauth_starts_tenant_principal
  ON public.integration_oauth_starts (tenant_id, principal_id);
CREATE INDEX IF NOT EXISTS idx_integration_oauth_starts_expiry
  ON public.integration_oauth_starts (expires_at);

CREATE TABLE IF NOT EXISTS public.integration_provider_decisions (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              uuid,
  catalogue_operation_id text   NOT NULL,
  provider               text   NOT NULL,
  product_version        text   NOT NULL,
  country                text   NOT NULL,
  currency               text,
  account_ref            text   NOT NULL,
  signing_key_ref        text,
  environment            text   NOT NULL DEFAULT 'sandbox',
  status                 text   NOT NULL DEFAULT 'CANDIDATE',
  evidence_digest        text   NOT NULL,
  evidence               jsonb  NOT NULL DEFAULT '[]'::jsonb,
  required_evidence      text[] NOT NULL DEFAULT '{}',
  admitted_purposes      text[] NOT NULL DEFAULT '{}',
  valid_from             timestamptz(6) NOT NULL,
  valid_to               timestamptz(6),
  superseded_by          uuid,
  invalidated_at         timestamptz(6),
  invalidated_reason     text,
  created_by             uuid,
  reviewed_by            uuid,
  created_at             timestamptz(6) NOT NULL DEFAULT now(),
  updated_at             timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT integration_provider_decisions_environment_check CHECK (environment IN ('sandbox', 'live')),
  CONSTRAINT integration_provider_decisions_status_check
    CHECK (status IN ('CANDIDATE', 'SANDBOX_VERIFIED', 'LIVE_APPROVED', 'DISABLED', 'SUPERSEDED', 'INVALIDATED')),
  CONSTRAINT integration_provider_decisions_window_check CHECK (valid_to IS NULL OR valid_to > valid_from),
  CONSTRAINT integration_provider_decisions_invalidated_check
    CHECK (status <> 'INVALIDATED' OR invalidated_at IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_integration_provider_decisions_lookup
  ON public.integration_provider_decisions (tenant_id, provider, catalogue_operation_id);

ALTER TABLE public.integration_settings
  ADD COLUMN IF NOT EXISTS decision_id uuid,
  ADD COLUMN IF NOT EXISTS token_version integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS oauth_token_encrypted text,
  ADD COLUMN IF NOT EXISTS oauth_status text,
  ADD COLUMN IF NOT EXISTS oauth_account_ref text,
  ADD COLUMN IF NOT EXISTS oauth_scopes text[] NOT NULL DEFAULT '{}';

ALTER TABLE public.file_records
  ADD COLUMN IF NOT EXISTS confirmed_hash text,
  ADD COLUMN IF NOT EXISTS confirmed_version text,
  ADD COLUMN IF NOT EXISTS promoted_path text,
  ADD COLUMN IF NOT EXISTS promoted_version text,
  ADD COLUMN IF NOT EXISTS lifecycle_changed_at timestamptz(6),
  ADD COLUMN IF NOT EXISTS lifecycle_changed_by uuid;

ALTER TABLE public.integration_oauth_starts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integration_provider_decisions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS integration_oauth_starts_deny_direct ON public.integration_oauth_starts;
CREATE POLICY integration_oauth_starts_deny_direct ON public.integration_oauth_starts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS integration_provider_decisions_deny_direct ON public.integration_provider_decisions;
CREATE POLICY integration_provider_decisions_deny_direct ON public.integration_provider_decisions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- integration_settings keeps its pre-existing tenant RLS policies (20260404000002), so a
-- table-level grant would let a browser role read the new token ciphertext or plant
-- custody columns. Narrow the browser grants to columns: the OAuth custody columns are
-- written only by the backend, and oauth_token_encrypted is never readable by a browser.
REVOKE SELECT, INSERT, UPDATE ON TABLE public.integration_settings FROM anon, authenticated;
GRANT SELECT (id, tenant_id, integration_type, provider, is_active, config_encrypted, last_synced_at,
              created_at, updated_at, decision_id, token_version, oauth_status, oauth_account_ref, oauth_scopes)
  ON public.integration_settings TO authenticated;
GRANT INSERT (id, tenant_id, integration_type, provider, is_active, config_encrypted, last_synced_at,
              created_at, updated_at)
  ON public.integration_settings TO authenticated;
GRANT UPDATE (integration_type, provider, is_active, config_encrypted, last_synced_at, updated_at)
  ON public.integration_settings TO authenticated;

REVOKE ALL ON TABLE public.integration_oauth_starts FROM anon, authenticated;
REVOKE ALL ON TABLE public.integration_provider_decisions FROM anon, authenticated;

COMMIT;
