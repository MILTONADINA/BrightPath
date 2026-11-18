-- Feature 74 BPB-PROVIDER-DATA-EXCHANGE (BP-BLUEPRINT-0457-001, BP-BLUEPRINT-0458-001,
-- BP-CRASH-DIAGNOSTICS-001). Additive tables only (rollout step 1). Every table has RLS
-- on and a deny-direct policy: access is only through NestJS, which predicates tenant
-- and school explicitly. Two tables are control-plane catalogue classes with no
-- tenant_id (exchange_connections, exchange_schema_versions, diagnostics_profiles):
-- server-derived scope, no tenant write, independently reviewed.
BEGIN;

CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;

-- FR-001: connection catalogue (control-plane). A row is a candidate until all
-- evidence keys are present; the policy helper decides, never this table.
CREATE TABLE IF NOT EXISTS public.exchange_connections (
  connection   text PRIMARY KEY CHECK (connection ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  kind         text NOT NULL CHECK (kind IN ('government_exam', 'government_tax', 'accounting_gl', 'lms_lti_scorm', 'identity_registry')),
  legal_owner  text,
  evidence     jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

-- FR-002: schema/version/effective-date catalogue (control-plane).
CREATE TABLE IF NOT EXISTS public.exchange_schema_versions (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  connection            text NOT NULL REFERENCES public.exchange_connections(connection) ON DELETE RESTRICT,
  version               text NOT NULL CHECK (btrim(version) <> '' AND char_length(version) <= 64),
  effective_from        date NOT NULL,
  effective_to          date,
  status                text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'withdrawn')),
  legal_owner           text NOT NULL,
  certification_status  text NOT NULL DEFAULT 'uncertified' CHECK (certification_status IN ('uncertified', 'sandbox', 'certified')),
  created_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT exchange_schema_versions_period_chk CHECK (effective_to IS NULL OR effective_to >= effective_from),
  CONSTRAINT exchange_schema_versions_key UNIQUE (connection, version)
);

-- FR-002 / FR-005: effective-dated, provenance-bearing identifier mappings.
CREATE TABLE IF NOT EXISTS public.identifier_mappings (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL,
  connection       text NOT NULL REFERENCES public.exchange_connections(connection) ON DELETE RESTRICT,
  internal_id      uuid NOT NULL,
  external_id      text NOT NULL CHECK (btrim(external_id) <> '' AND char_length(external_id) <= 128),
  effective_from   date NOT NULL,
  effective_to     date,
  provenance       text NOT NULL CHECK (btrim(provenance) <> ''),
  version_no       integer NOT NULL DEFAULT 1 CHECK (version_no >= 1),
  created_by       uuid NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT identifier_mappings_period_chk CHECK (effective_to IS NULL OR effective_to >= effective_from),
  CONSTRAINT identifier_mappings_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE CASCADE,
  -- One internal identifier has at most one mapping on any day per connection.
  CONSTRAINT identifier_mappings_internal_no_overlap EXCLUDE USING gist (
    tenant_id WITH =, connection WITH =, internal_id WITH =,
    daterange(effective_from, effective_to, '[]') WITH &&
  ),
  -- One external identifier never maps to two learners in an overlapping period.
  CONSTRAINT identifier_mappings_external_no_overlap EXCLUDE USING gist (
    tenant_id WITH =, connection WITH =, external_id WITH =,
    daterange(effective_from, effective_to, '[]') WITH &&
  )
);
CREATE INDEX IF NOT EXISTS identifier_mappings_scope_idx
  ON public.identifier_mappings (tenant_id, organization_id, connection, internal_id);

-- FR-004: verified recipient registry. The address is stored only as a hash.
CREATE TABLE IF NOT EXISTS public.external_recipients (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id     uuid NOT NULL,
  intent_id           uuid NOT NULL,
  display_name        text NOT NULL CHECK (btrim(display_name) <> '' AND char_length(display_name) <= 200),
  channel             text NOT NULL CHECK (channel IN ('email', 'sftp', 'api', 'manual_upload')),
  address_hash        text NOT NULL CHECK (address_hash ~ '^[a-f0-9]{64}$'),
  purposes            text[] NOT NULL CHECK (cardinality(purposes) BETWEEN 1 AND 20),
  verification_state  text NOT NULL DEFAULT 'pending' CHECK (verification_state IN ('pending', 'verified', 'revoked')),
  verification_evidence text,
  verified_at         timestamptz,
  verified_by         uuid,
  expires_at          timestamptz,
  created_by          uuid NOT NULL,
  created_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT external_recipients_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE CASCADE,
  CONSTRAINT external_recipients_verified_chk CHECK (
    verification_state <> 'verified'
    OR (verified_at IS NOT NULL AND verified_by IS NOT NULL AND expires_at IS NOT NULL AND verification_evidence IS NOT NULL)
  ),
  CONSTRAINT external_recipients_id_scope_key UNIQUE (id, tenant_id, organization_id),
  CONSTRAINT external_recipients_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT external_recipients_address_key UNIQUE (tenant_id, address_hash)
);

-- FR-003 / US-74.1: one submission attempt. A correction is a NEW submission that
-- links the one it corrects; nothing is overwritten.
CREATE TABLE IF NOT EXISTS public.exchange_submissions (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id          uuid NOT NULL,
  intent_id                uuid NOT NULL,
  connection               text NOT NULL REFERENCES public.exchange_connections(connection) ON DELETE RESTRICT,
  schema_version_id        uuid REFERENCES public.exchange_schema_versions(id) ON DELETE RESTRICT,
  requested_version        text NOT NULL,
  purpose                  text NOT NULL,
  status                   text NOT NULL CHECK (status IN ('refused', 'pending', 'sent', 'indeterminate')),
  refusal_code             text,
  corrections              jsonb NOT NULL DEFAULT '[]'::jsonb,
  record_count             integer NOT NULL CHECK (record_count >= 0),
  accepted_count           integer NOT NULL CHECK (accepted_count >= 0),
  is_partial               boolean NOT NULL DEFAULT false,
  payload_digest           text NOT NULL CHECK (payload_digest ~ '^[a-f0-9]{64}$'),
  corrects_submission_id   uuid,
  submitted_by             uuid NOT NULL,
  created_at               timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT exchange_submissions_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE CASCADE,
  CONSTRAINT exchange_submissions_id_scope_key UNIQUE (id, tenant_id, organization_id),
  CONSTRAINT exchange_submissions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT exchange_submissions_corrects_fk FOREIGN KEY (corrects_submission_id, tenant_id, organization_id)
    REFERENCES public.exchange_submissions (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT exchange_submissions_refused_chk CHECK ((status = 'refused') = (refusal_code IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS exchange_submissions_scope_idx
  ON public.exchange_submissions (tenant_id, organization_id, created_at DESC);

-- FR-003: typed receipts, append-only.
CREATE TABLE IF NOT EXISTS public.exchange_receipts (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id     uuid NOT NULL,
  submission_id       uuid NOT NULL,
  intent_id           uuid NOT NULL,
  kind                text NOT NULL CHECK (kind IN ('accepted', 'rejected', 'correction_required')),
  external_reference  text CHECK (external_reference IS NULL OR char_length(external_reference) <= 128),
  corrections         jsonb NOT NULL DEFAULT '[]'::jsonb,
  received_at         timestamptz NOT NULL,
  recorded_by         uuid NOT NULL,
  recorded_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT exchange_receipts_submission_fk FOREIGN KEY (submission_id, tenant_id, organization_id)
    REFERENCES public.exchange_submissions (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT exchange_receipts_intent_key UNIQUE (tenant_id, intent_id)
);
CREATE INDEX IF NOT EXISTS exchange_receipts_submission_idx
  ON public.exchange_receipts (tenant_id, organization_id, submission_id, recorded_at);

-- FR-004: immutable, purpose-bound export snapshot.
CREATE TABLE IF NOT EXISTS public.export_snapshots (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id   uuid NOT NULL,
  intent_id         uuid NOT NULL,
  dataset           text NOT NULL CHECK (dataset IN ('students', 'staff')),
  purpose           text NOT NULL,
  recipient_id      uuid NOT NULL,
  columns           text[] NOT NULL CHECK (cardinality(columns) >= 1),
  row_count         integer NOT NULL CHECK (row_count >= 0),
  is_partial        boolean NOT NULL,
  partial_reason    text,
  expires_at        timestamptz NOT NULL,
  acknowledged_at   timestamptz NOT NULL,
  created_by        uuid NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT export_snapshots_recipient_fk FOREIGN KEY (recipient_id, tenant_id, organization_id)
    REFERENCES public.external_recipients (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT export_snapshots_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT export_snapshots_partial_chk CHECK (is_partial = (partial_reason IS NOT NULL)),
  CONSTRAINT export_snapshots_expiry_chk CHECK (expires_at > created_at)
);
CREATE INDEX IF NOT EXISTS export_snapshots_scope_idx
  ON public.export_snapshots (tenant_id, organization_id, created_at DESC);

-- FR-007..FR-010: per-environment diagnostics decision (control-plane). Disabled by default.
CREATE TABLE IF NOT EXISTS public.diagnostics_profiles (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  environment      text NOT NULL UNIQUE CHECK (environment ~ '^[a-z][a-z0-9-]{1,31}$'),
  provider         text NOT NULL DEFAULT 'none',
  enabled          boolean NOT NULL DEFAULT false,
  kill_switch      boolean NOT NULL DEFAULT false,
  field_allowlist  text[] NOT NULL DEFAULT '{}',
  sampling         numeric(4, 3) NOT NULL DEFAULT 0 CHECK (sampling >= 0 AND sampling <= 1),
  region           text,
  retention_days   integer CHECK (retention_days IS NULL OR retention_days > 0),
  admission        jsonb NOT NULL DEFAULT '{}'::jsonb,
  approved_by      uuid,
  approved_at      timestamptz,
  updated_at       timestamptz NOT NULL DEFAULT now()
);

-- Append-only guard for immutable disclosure facts.
CREATE OR REPLACE FUNCTION public.bp_provider_exchange_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME USING ERRCODE = '55000';
END;
$$;

DROP TRIGGER IF EXISTS exchange_receipts_append_only ON public.exchange_receipts;
CREATE TRIGGER exchange_receipts_append_only
  BEFORE UPDATE OR DELETE ON public.exchange_receipts
  FOR EACH ROW EXECUTE FUNCTION public.bp_provider_exchange_append_only_guard();
DROP TRIGGER IF EXISTS exchange_receipts_no_truncate ON public.exchange_receipts;
CREATE TRIGGER exchange_receipts_no_truncate
  BEFORE TRUNCATE ON public.exchange_receipts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_provider_exchange_append_only_guard();

-- A submission's status advances (pending -> sent/indeterminate) but is never deleted;
-- its refusal, digest and correction linkage are fixed at creation.
DROP TRIGGER IF EXISTS exchange_submissions_no_delete ON public.exchange_submissions;
CREATE TRIGGER exchange_submissions_no_delete
  BEFORE DELETE ON public.exchange_submissions
  FOR EACH ROW EXECUTE FUNCTION public.bp_provider_exchange_append_only_guard();

DROP TRIGGER IF EXISTS export_snapshots_append_only ON public.export_snapshots;
CREATE TRIGGER export_snapshots_append_only
  BEFORE UPDATE OR DELETE ON public.export_snapshots
  FOR EACH ROW EXECUTE FUNCTION public.bp_provider_exchange_append_only_guard();

ALTER TABLE public.exchange_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exchange_schema_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.identifier_mappings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.external_recipients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exchange_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exchange_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.export_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diagnostics_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS exchange_connections_deny_direct ON public.exchange_connections;
CREATE POLICY exchange_connections_deny_direct ON public.exchange_connections
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS exchange_schema_versions_deny_direct ON public.exchange_schema_versions;
CREATE POLICY exchange_schema_versions_deny_direct ON public.exchange_schema_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS identifier_mappings_deny_direct ON public.identifier_mappings;
CREATE POLICY identifier_mappings_deny_direct ON public.identifier_mappings
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS external_recipients_deny_direct ON public.external_recipients;
CREATE POLICY external_recipients_deny_direct ON public.external_recipients
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS exchange_submissions_deny_direct ON public.exchange_submissions;
CREATE POLICY exchange_submissions_deny_direct ON public.exchange_submissions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS exchange_receipts_deny_direct ON public.exchange_receipts;
CREATE POLICY exchange_receipts_deny_direct ON public.exchange_receipts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS export_snapshots_deny_direct ON public.export_snapshots;
CREATE POLICY export_snapshots_deny_direct ON public.export_snapshots
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS diagnostics_profiles_deny_direct ON public.diagnostics_profiles;
CREATE POLICY diagnostics_profiles_deny_direct ON public.diagnostics_profiles
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
