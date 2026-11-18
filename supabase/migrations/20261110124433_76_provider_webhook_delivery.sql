-- Feature 76 (BPB-PROVIDER-WEBHOOK-DELIVERY; BP-BLUEPRINT-0459..0462-001).
-- Tenant outbound webhooks: subscriptions, single-use verification challenges,
-- encrypted signing keys, an immutable outbox, leased deliveries, durable
-- mutation intents, and independently recorded sandbox case results. Two
-- control-plane catalogue tables (event types, retention policies) are closed
-- classes without tenant_id: rows are platform-reviewed and server-read only.
--
-- BP-INT-WEBHOOK-001 is not admitted in any profile (O-76-1); these tables are
-- additive and unused until admission. RLS is enabled on every table and
-- direct access is denied to anon/authenticated; the backend (service_role)
-- predicates tenant_id and organization_id on every query.
--
-- Expand-only: no existing table or row is changed. Reversible by dropping the
-- new tables while no history exists.
BEGIN;

-- The baseline carries an unmodelled legacy webhook_deliveries (endpoint_id,
-- response_code) that no code path reads. It is set aside, not dropped, so any
-- rows it holds survive; its indexes are renamed because index names share the
-- schema namespace with the new table's. The archive is frozen: direct client
-- access is denied and UPDATE/DELETE raise. A later purge drops the table.
ALTER TABLE public.webhook_deliveries RENAME TO webhook_deliveries_legacy;
ALTER INDEX public.webhook_deliveries_pkey RENAME TO webhook_deliveries_legacy_pkey;
ALTER INDEX IF EXISTS public.idx_webhook_deliveries_tenant_id RENAME TO idx_webhook_deliveries_legacy_tenant_id;
ALTER INDEX IF EXISTS public.idx_webhook_deliveries_endpoint RENAME TO idx_webhook_deliveries_legacy_endpoint;
-- Cascading FKs would make tenant/endpoint deletes hit the freeze trigger.
ALTER TABLE public.webhook_deliveries_legacy
  DROP CONSTRAINT IF EXISTS webhook_deliveries_tenant_id_fkey,
  DROP CONSTRAINT IF EXISTS webhook_deliveries_endpoint_id_fkey;
ALTER TABLE public.webhook_deliveries_legacy ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS webhook_deliveries_tenant_iso ON public.webhook_deliveries_legacy;
REVOKE ALL ON public.webhook_deliveries_legacy FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS webhook_deliveries_legacy_deny_direct ON public.webhook_deliveries_legacy;
CREATE POLICY webhook_deliveries_legacy_deny_direct ON public.webhook_deliveries_legacy
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE OR REPLACE FUNCTION public.webhook_deliveries_legacy_frozen()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'webhook_deliveries_legacy is a frozen archive' USING ERRCODE = '55000';
END;
$$;
REVOKE ALL ON FUNCTION public.webhook_deliveries_legacy_frozen() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS webhook_deliveries_legacy_frozen ON public.webhook_deliveries_legacy;
CREATE TRIGGER webhook_deliveries_legacy_frozen
  BEFORE UPDATE OR DELETE ON public.webhook_deliveries_legacy
  FOR EACH ROW EXECUTE FUNCTION public.webhook_deliveries_legacy_frozen();
DROP TRIGGER IF EXISTS webhook_deliveries_legacy_frozen_truncate ON public.webhook_deliveries_legacy;
CREATE TRIGGER webhook_deliveries_legacy_frozen_truncate
  BEFORE TRUNCATE ON public.webhook_deliveries_legacy
  FOR EACH STATEMENT EXECUTE FUNCTION public.webhook_deliveries_legacy_frozen();

CREATE TABLE public.webhook_event_types (
  event_type VARCHAR(100) PRIMARY KEY,
  schema_version VARCHAR(20) NOT NULL,
  payload_contract_ref VARCHAR(200) NOT NULL,
  allowed_fields TEXT[] NOT NULL DEFAULT '{}',
  data_classes TEXT[] NOT NULL DEFAULT '{}',
  max_payload_bytes INTEGER,
  approved_by UUID,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT webhook_event_types_cap_check CHECK (max_payload_bytes IS NULL OR max_payload_bytes > 0)
);

CREATE TABLE public.webhook_retention_policies (
  version INTEGER PRIMARY KEY,
  outbox_retention_days INTEGER NOT NULL,
  history_retention_days INTEGER NOT NULL,
  decision_ref VARCHAR(200) NOT NULL,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT webhook_retention_policies_days_check CHECK (outbox_retention_days > 0 AND history_retention_days > 0)
);

CREATE TABLE public.webhook_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  events TEXT[] NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'PENDING_VERIFICATION',
  verified_at TIMESTAMPTZ,
  current_key_id UUID,
  version INTEGER NOT NULL DEFAULT 1,
  intent_id UUID NOT NULL,
  request_digest VARCHAR(64) NOT NULL,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT webhook_subscriptions_https_check CHECK (url LIKE 'https://%'),
  CONSTRAINT webhook_subscriptions_status_check CHECK (status IN ('PENDING_VERIFICATION', 'ACTIVE', 'DISABLED', 'REVOKED')),
  CONSTRAINT webhook_subscriptions_events_check CHECK (cardinality(events) BETWEEN 1 AND 50),
  CONSTRAINT webhook_subscriptions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT webhook_subscriptions_tenant_url_key UNIQUE (tenant_id, url)
);
CREATE INDEX idx_webhook_subscriptions_scope ON public.webhook_subscriptions (tenant_id, organization_id, id);

CREATE TABLE public.webhook_verification_challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  subscription_id UUID NOT NULL REFERENCES public.webhook_subscriptions(id) ON DELETE CASCADE,
  challenge_digest VARCHAR(64) NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_webhook_challenges_subscription ON public.webhook_verification_challenges (tenant_id, subscription_id);

CREATE TABLE public.webhook_signing_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  subscription_id UUID NOT NULL REFERENCES public.webhook_subscriptions(id) ON DELETE CASCADE,
  secret_encrypted TEXT NOT NULL,
  state VARCHAR(20) NOT NULL,
  valid_until TIMESTAMPTZ,
  rotated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT webhook_signing_keys_state_check CHECK (state IN ('CURRENT', 'PREVIOUS', 'REVOKED'))
);
CREATE INDEX idx_webhook_signing_keys_state ON public.webhook_signing_keys (tenant_id, subscription_id, state);
CREATE UNIQUE INDEX webhook_signing_keys_one_current ON public.webhook_signing_keys (subscription_id) WHERE state = 'CURRENT';

CREATE TABLE public.webhook_outbox (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  event_type VARCHAR(100) NOT NULL,
  schema_version VARCHAR(20) NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  payload_digest VARCHAR(64) NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ,
  payload_purged_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_webhook_outbox_scope ON public.webhook_outbox (tenant_id, organization_id);

CREATE TABLE public.webhook_deliveries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  outbox_id UUID NOT NULL REFERENCES public.webhook_outbox(id) ON DELETE CASCADE,
  subscription_id UUID NOT NULL REFERENCES public.webhook_subscriptions(id) ON DELETE CASCADE,
  attempt INTEGER NOT NULL DEFAULT 0,
  replay_count INTEGER NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  lease_owner VARCHAR(100),
  lease_expires_at TIMESTAMPTZ,
  next_attempt_at TIMESTAMPTZ,
  last_attempt_at TIMESTAMPTZ,
  last_status_class VARCHAR(40),
  resolved_addr_class VARCHAR(20),
  indeterminate BOOLEAN NOT NULL DEFAULT false,
  signing_key_id UUID,
  latency_ms INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT webhook_deliveries_status_check CHECK (status IN ('PENDING', 'IN_FLIGHT', 'DELIVERED', 'FAILED', 'CANCELLED')),
  CONSTRAINT webhook_deliveries_lease_check CHECK ((lease_owner IS NULL) = (lease_expires_at IS NULL)),
  CONSTRAINT webhook_deliveries_logical_key UNIQUE (outbox_id, subscription_id)
);
CREATE INDEX idx_webhook_deliveries_due ON public.webhook_deliveries (status, next_attempt_at);
CREATE INDEX idx_webhook_deliveries_history ON public.webhook_deliveries (tenant_id, organization_id, subscription_id, id);

CREATE TABLE public.webhook_mutation_intents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  intent_id UUID NOT NULL,
  operation VARCHAR(40) NOT NULL,
  request_digest VARCHAR(64) NOT NULL,
  subscription_id UUID NOT NULL,
  result JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT webhook_mutation_intents_key UNIQUE (tenant_id, intent_id)
);

CREATE TABLE public.provider_sandbox_case_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  run_id UUID NOT NULL,
  case_id VARCHAR(60) NOT NULL,
  environment VARCHAR(20) NOT NULL,
  expected_outcome VARCHAR(20) NOT NULL,
  observed_outcome VARCHAR(20) NOT NULL,
  reason_class VARCHAR(60) NOT NULL,
  matched BOOLEAN NOT NULL,
  real_effect BOOLEAN NOT NULL DEFAULT false,
  recorded_by UUID,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT provider_sandbox_case_records_sandbox_check CHECK (environment = 'sandbox'),
  CONSTRAINT provider_sandbox_case_records_no_effect_check CHECK (real_effect = false)
);
CREATE INDEX idx_provider_sandbox_records_scope ON public.provider_sandbox_case_records (tenant_id, id);

ALTER TABLE public.webhook_event_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_retention_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_verification_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_signing_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_mutation_intents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_sandbox_case_records ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.webhook_event_types FROM anon, authenticated;
REVOKE ALL ON public.webhook_retention_policies FROM anon, authenticated;
REVOKE ALL ON public.webhook_subscriptions FROM anon, authenticated;
REVOKE ALL ON public.webhook_verification_challenges FROM anon, authenticated;
REVOKE ALL ON public.webhook_signing_keys FROM anon, authenticated;
REVOKE ALL ON public.webhook_outbox FROM anon, authenticated;
REVOKE ALL ON public.webhook_deliveries FROM anon, authenticated;
REVOKE ALL ON public.webhook_mutation_intents FROM anon, authenticated;
REVOKE ALL ON public.provider_sandbox_case_records FROM anon, authenticated;

DROP POLICY IF EXISTS webhook_event_types_deny_direct ON public.webhook_event_types;
CREATE POLICY webhook_event_types_deny_direct ON public.webhook_event_types
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS webhook_retention_policies_deny_direct ON public.webhook_retention_policies;
CREATE POLICY webhook_retention_policies_deny_direct ON public.webhook_retention_policies
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS webhook_subscriptions_deny_direct ON public.webhook_subscriptions;
CREATE POLICY webhook_subscriptions_deny_direct ON public.webhook_subscriptions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS webhook_verification_challenges_deny_direct ON public.webhook_verification_challenges;
CREATE POLICY webhook_verification_challenges_deny_direct ON public.webhook_verification_challenges
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS webhook_signing_keys_deny_direct ON public.webhook_signing_keys;
CREATE POLICY webhook_signing_keys_deny_direct ON public.webhook_signing_keys
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS webhook_outbox_deny_direct ON public.webhook_outbox;
CREATE POLICY webhook_outbox_deny_direct ON public.webhook_outbox
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS webhook_deliveries_deny_direct ON public.webhook_deliveries;
CREATE POLICY webhook_deliveries_deny_direct ON public.webhook_deliveries
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS webhook_mutation_intents_deny_direct ON public.webhook_mutation_intents;
CREATE POLICY webhook_mutation_intents_deny_direct ON public.webhook_mutation_intents
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS provider_sandbox_case_records_deny_direct ON public.provider_sandbox_case_records;
CREATE POLICY provider_sandbox_case_records_deny_direct ON public.provider_sandbox_case_records
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
