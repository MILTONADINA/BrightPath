-- BPB-LMS-OFFLINE-EXPERIENCE (features/feature-69-lms-offline-experience.md):
-- dormant, non-activating tables for bounded LMS offline delivery. Nothing here
-- enables an operation: FIRST_SCHOOL_PORTAL_V1 lists none of these rows and the
-- server denies every route (404 RELEASE.OPERATION.DISABLED).
--
-- Tenant-scoped tables carry tenant_id and the ADR-006 leaf organization_id.
-- lms_measurement_evidence has no tenant_id: closed catalogue class
-- CONTROL_PLANE (STRUCT-CLOSED-CLASS, decided 2026-10-09), owner: release
-- tooling; server-derived scope (profile_id); no tenant route writes it; RLS
-- deny-by-default for tenant roles; append-only; never contains learner data.
--
-- Expand step only (Rollout step 1): new tables plus one nullable column on
-- offline_packs. Down path (manual, reverse order):
--   ALTER TABLE public.offline_packs DROP COLUMN authorization_id;
--   DROP TABLE public.lms_channel_authorizations, public.lms_transfer_limits,
--     public.lms_media_representations, public.lms_measurement_evidence,
--     public.lms_offline_quiz_proofs, public.lms_offline_leases,
--     public.lms_offline_authorizations;
--   DROP FUNCTION public.bpb_lms_offline_reject_change();
--   DROP FUNCTION public.bpb_lms_offline_lease_guard();
BEGIN;

CREATE TABLE public.lms_offline_authorizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  principal_id UUID NOT NULL,
  resource_kind VARCHAR(40) NOT NULL CHECK (resource_kind IN ('course_material')),
  resource_id UUID NOT NULL,
  resource_version VARCHAR(64) NOT NULL,
  data_class VARCHAR(64) NOT NULL
    CHECK (data_class NOT IN ('answer_key', 'accommodation', 'moderation', 'safeguarding', 'research')),
  byte_bound BIGINT NOT NULL CHECK (byte_bound > 0),
  item_bound INTEGER NOT NULL CHECK (item_bound > 0),
  expires_at TIMESTAMPTZ NOT NULL,
  integrity_hash VARCHAR(64) NOT NULL CHECK (integrity_hash ~ '^[a-f0-9]{64}$'),
  revocation_rule_ref VARCHAR(128) NOT NULL,
  custody_key_ref VARCHAR(128) NOT NULL,
  recovery_rule_ref VARCHAR(128) NOT NULL,
  intent_id UUID NOT NULL,
  request_digest VARCHAR(64) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_lms_offline_auth_scope UNIQUE
    (tenant_id, organization_id, principal_id, resource_kind, resource_id, resource_version),
  CONSTRAINT uq_lms_offline_auth_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT uq_lms_offline_auth_same_scope UNIQUE (id, tenant_id, organization_id)
);
CREATE INDEX idx_lms_offline_auth_principal
  ON public.lms_offline_authorizations (tenant_id, organization_id, principal_id);

CREATE TABLE public.lms_offline_leases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  authorization_id UUID NOT NULL,
  principal_id UUID NOT NULL,
  device_id VARCHAR(128) NOT NULL,
  byte_bound BIGINT NOT NULL CHECK (byte_bound > 0),
  issued_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  superseded_at TIMESTAMPTZ,
  renewed_from_lease_id UUID REFERENCES public.lms_offline_leases(id),
  revoked_at TIMESTAMPTZ,
  revoke_reason VARCHAR(40),
  revoked_by UUID,
  revoke_intent_id UUID,
  revoke_digest VARCHAR(64),
  intent_id UUID NOT NULL,
  request_digest VARCHAR(64) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_lms_offline_lease_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT lms_offline_lease_window CHECK (expires_at > issued_at),
  CONSTRAINT lms_offline_lease_revocation CHECK (
    (revoked_at IS NULL AND revoke_reason IS NULL AND revoked_by IS NULL)
    OR (revoked_at IS NOT NULL AND revoke_reason IS NOT NULL AND revoked_by IS NOT NULL)
  ),
  CONSTRAINT fk_lms_offline_lease_auth_same_scope
    FOREIGN KEY (authorization_id, tenant_id, organization_id)
    REFERENCES public.lms_offline_authorizations (id, tenant_id, organization_id)
);
CREATE INDEX idx_lms_offline_lease_partition
  ON public.lms_offline_leases (tenant_id, organization_id, principal_id, device_id);
CREATE INDEX idx_lms_offline_lease_auth
  ON public.lms_offline_leases (tenant_id, organization_id, authorization_id);

CREATE TABLE public.lms_offline_quiz_proofs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  profile_id VARCHAR(64) NOT NULL,
  proof_kind VARCHAR(40) NOT NULL CHECK (proof_kind IN (
    'leakage_integrity_threat_model', 'authoritative_timing', 'bounded_attempt_package',
    'anti_replay', 'crash_recovery', 'clock_tamper', 'reconciliation'
  )),
  receipt_ref VARCHAR(128) NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_lms_offline_quiz_proof UNIQUE (tenant_id, organization_id, profile_id, proof_kind)
);

-- CONTROL_PLANE (see header): no tenant_id by declared closed class.
CREATE TABLE public.lms_measurement_evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id VARCHAR(64) NOT NULL,
  journey VARCHAR(64) NOT NULL,
  artifact_hash VARCHAR(64) NOT NULL,
  device_model VARCHAR(128) NOT NULL,
  device_ram_mb INTEGER NOT NULL CHECK (device_ram_mb > 0),
  network_profile VARCHAR(64) NOT NULL,
  downlink_kbps INTEGER NOT NULL CHECK (downlink_kbps > 0),
  rtt_ms INTEGER NOT NULL CHECK (rtt_ms >= 0),
  bytes BIGINT CHECK (bytes >= 0),
  latency_ms INTEGER CHECK (latency_ms >= 0),
  memory_mb INTEGER CHECK (memory_mb >= 0),
  battery_pct NUMERIC(5, 2) CHECK (battery_pct >= 0 AND battery_pct <= 100),
  accessibility_mode BOOLEAN NOT NULL,
  accessibility_checks JSONB,
  thresholds_version VARCHAR(64) NOT NULL,
  passed BOOLEAN NOT NULL,
  recorded_by_tool VARCHAR(64) NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_lms_measurement_profile_journey
  ON public.lms_measurement_evidence (profile_id, journey, recorded_at DESC);

CREATE TABLE public.lms_media_representations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  material_id UUID NOT NULL REFERENCES public.course_materials(id) ON DELETE CASCADE,
  profile_id VARCHAR(64) NOT NULL,
  codec VARCHAR(16) NOT NULL,
  container VARCHAR(16) NOT NULL,
  measured_compatible BOOLEAN NOT NULL DEFAULT false,
  decode_cost_ok BOOLEAN NOT NULL DEFAULT false,
  byte_size BIGINT NOT NULL CHECK (byte_size > 0),
  licence_download_allowed BOOLEAN NOT NULL DEFAULT false,
  privacy_download_allowed BOOLEAN NOT NULL DEFAULT false,
  download_expires_at TIMESTAMPTZ,
  storage_authority_ref VARCHAR(128),
  alternative_ref VARCHAR(128),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_lms_media_rep_material
  ON public.lms_media_representations (tenant_id, organization_id, material_id);

CREATE TABLE public.lms_transfer_limits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  profile_id VARCHAR(64) NOT NULL,
  category VARCHAR(64) NOT NULL,
  limit_bytes BIGINT NOT NULL CHECK (limit_bytes > 0),
  resumable_approved BOOLEAN NOT NULL DEFAULT false,
  evidence_ref VARCHAR(128) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_lms_transfer_limit UNIQUE (tenant_id, organization_id, profile_id, category)
);

CREATE TABLE public.lms_channel_authorizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  principal_id UUID NOT NULL,
  channel VARCHAR(32) NOT NULL CHECK (channel IN ('sms_assignment_notice', 'ussd_grades')),
  identity_binding_ref VARCHAR(128),
  disclosure_class VARCHAR(32),
  provider_ref VARCHAR(64),
  consent_ref VARCHAR(128),
  granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ,
  CONSTRAINT uq_lms_channel_grant UNIQUE (tenant_id, organization_id, principal_id, channel)
);

-- offline_packs (extend): the authorization a pack migrates onto (Rollout step 3).
ALTER TABLE public.offline_packs ADD COLUMN authorization_id UUID
  REFERENCES public.lms_offline_authorizations(id);
CREATE INDEX idx_offline_packs_authorization_id
  ON public.offline_packs (authorization_id) WHERE authorization_id IS NOT NULL;

-- Append-only guard for evidence and proof receipts.
CREATE OR REPLACE FUNCTION public.bpb_lms_offline_reject_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION '% is append-only (%)', TG_TABLE_NAME, TG_OP;
END;
$$;
REVOKE ALL ON FUNCTION public.bpb_lms_offline_reject_change() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER lms_measurement_evidence_append_only
BEFORE UPDATE OR DELETE ON public.lms_measurement_evidence
FOR EACH ROW EXECUTE FUNCTION public.bpb_lms_offline_reject_change();

CREATE TRIGGER lms_offline_quiz_proofs_append_only
BEFORE UPDATE OR DELETE ON public.lms_offline_quiz_proofs
FOR EACH ROW EXECUTE FUNCTION public.bpb_lms_offline_reject_change();

-- Revoked leases are immutable; a lease row is never deleted.
CREATE OR REPLACE FUNCTION public.bpb_lms_offline_lease_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'lms_offline_leases rows are never deleted';
  END IF;
  IF OLD.revoked_at IS NOT NULL THEN
    RAISE EXCEPTION 'a revoked lms_offline_leases row is immutable';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.bpb_lms_offline_lease_guard() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER lms_offline_leases_guard
BEFORE UPDATE OR DELETE ON public.lms_offline_leases
FOR EACH ROW EXECUTE FUNCTION public.bpb_lms_offline_lease_guard();

-- Row level security: enabled on every new table with an explicit deny policy
-- for the non-bypass client roles. Backend access is service_role only.
ALTER TABLE public.lms_offline_authorizations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.lms_offline_authorizations FROM anon, authenticated;
CREATE POLICY lms_offline_authorizations_deny_direct ON public.lms_offline_authorizations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.lms_offline_leases ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.lms_offline_leases FROM anon, authenticated;
CREATE POLICY lms_offline_leases_deny_direct ON public.lms_offline_leases
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.lms_offline_quiz_proofs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.lms_offline_quiz_proofs FROM anon, authenticated;
CREATE POLICY lms_offline_quiz_proofs_deny_direct ON public.lms_offline_quiz_proofs
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.lms_measurement_evidence ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.lms_measurement_evidence FROM anon, authenticated;
CREATE POLICY lms_measurement_evidence_deny_direct ON public.lms_measurement_evidence
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.lms_media_representations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.lms_media_representations FROM anon, authenticated;
CREATE POLICY lms_media_representations_deny_direct ON public.lms_media_representations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.lms_transfer_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.lms_transfer_limits FROM anon, authenticated;
CREATE POLICY lms_transfer_limits_deny_direct ON public.lms_transfer_limits
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.lms_channel_authorizations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.lms_channel_authorizations FROM anon, authenticated;
CREATE POLICY lms_channel_authorizations_deny_direct ON public.lms_channel_authorizations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- Least privilege for the backend role: evidence, proofs and authorizations
-- are insert-only; only leases are updated (supersession and revocation).
REVOKE ALL ON TABLE public.lms_measurement_evidence FROM service_role;
GRANT SELECT, INSERT ON TABLE public.lms_measurement_evidence TO service_role;
REVOKE ALL ON TABLE public.lms_offline_quiz_proofs FROM service_role;
GRANT SELECT, INSERT ON TABLE public.lms_offline_quiz_proofs TO service_role;
REVOKE ALL ON TABLE public.lms_offline_authorizations FROM service_role;
GRANT SELECT, INSERT ON TABLE public.lms_offline_authorizations TO service_role;
REVOKE ALL ON TABLE public.lms_offline_leases FROM service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.lms_offline_leases TO service_role;

COMMIT;
