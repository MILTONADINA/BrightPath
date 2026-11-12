-- Feature 55 (BPB-API-PROVIDER-OBSERVABILITY): provider-callback contracts,
-- server-held routing, durable receipts and reconciliation records, durable
-- abuse-budget counters and artifact-bound operation evidence links.
--
-- Every table enables RLS and states an explicit deny-direct policy for the
-- client roles; the backend reaches them only as service_role and predicates
-- tenant/school scope itself (CLAUDE.md rule 8). Nothing here enables any
-- provider callback: provider_operation_contracts and provider_callback_accounts
-- ship EMPTY and `enabled` defaults to false (release 1 admits no callback).
--
-- Tables without tenant_id are closed control-plane catalogue classes with
-- server-derived scope:
--   provider_operation_contracts  PROVIDER_OPERATION_CONTRACT (reviewed contracts)
--   abuse_budget_counters         ABUSE_BUDGET (pre-auth counters; tenant_id nullable)
--   operation_evidence_links      OPERATION_EVIDENCE (opaque ids and digests only)
-- No retention period is defaulted here (LB-08 open); counters carry expires_at
-- so a bounded prune job can remove expired windows.
BEGIN;

CREATE TABLE IF NOT EXISTS public.provider_operation_contracts (
  provider_operation    varchar(96) NOT NULL,
  contract_version      integer     NOT NULL CHECK (contract_version >= 1),
  callback_class        varchar(20) NOT NULL CHECK (callback_class IN ('payment', 'communication')),
  algorithm             varchar(20) NOT NULL CHECK (algorithm = 'hmac-sha256'),
  replay_window_seconds integer     NOT NULL CHECK (replay_window_seconds > 0),
  payload_max_bytes     integer     NOT NULL CHECK (payload_max_bytes > 0),
  enabled               boolean     NOT NULL DEFAULT false,
  created_at            timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT provider_operation_contracts_pkey PRIMARY KEY (provider_operation, contract_version)
);

CREATE TABLE IF NOT EXISTS public.provider_callback_accounts (
  id                   uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_id            uuid        NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id      uuid,
  provider_operation   varchar(96) NOT NULL,
  provider_account_ref varchar(128) NOT NULL,
  environment          varchar(16) NOT NULL CHECK (environment IN ('sandbox', 'production')),
  key_refs             varchar(64)[] NOT NULL DEFAULT '{}' CHECK (cardinality(key_refs) <= 2),
  enabled              boolean     NOT NULL DEFAULT false,
  created_at           timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT uq_provider_callback_accounts_route UNIQUE (provider_operation, provider_account_ref, environment),
  CONSTRAINT fk_provider_callback_accounts_org FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_provider_callback_accounts_scope
  ON public.provider_callback_accounts (tenant_id, organization_id);

CREATE TABLE IF NOT EXISTS public.provider_callback_receipts (
  id                   uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_id            uuid        NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id      uuid,
  provider_operation   varchar(96) NOT NULL,
  contract_version     integer     NOT NULL,
  provider_account_ref varchar(128) NOT NULL,
  environment          varchar(16) NOT NULL CHECK (environment IN ('sandbox', 'production')),
  provider_event_id    varchar(128) NOT NULL,
  raw_body_sha256      char(64)    NOT NULL,
  key_id               varchar(64) NOT NULL,
  delivery_nonces      char(64)[]  NOT NULL DEFAULT '{}' CHECK (cardinality(delivery_nonces) <= 16),
  duplicate_count      integer     NOT NULL DEFAULT 0 CHECK (duplicate_count >= 0),
  received_at          timestamptz(6) NOT NULL,
  verified_at          timestamptz(6) NOT NULL,
  state                varchar(20) NOT NULL CHECK (state IN ('RECEIVED', 'APPLIED', 'DUPLICATE', 'CONFLICT', 'RECONCILED', 'REJECTED_LATE')),
  retained_result      jsonb       NOT NULL DEFAULT '{}'::jsonb,
  intent_id            uuid,
  effect_id            uuid,
  version              integer     NOT NULL DEFAULT 1 CHECK (version >= 1),
  updated_at           timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT uq_provider_callback_receipts_event
    UNIQUE (provider_operation, provider_account_ref, environment, provider_event_id),
  CONSTRAINT uq_provider_callback_receipts_tenant_identity UNIQUE (tenant_id, id),
  CONSTRAINT fk_provider_callback_receipts_org FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT fk_provider_callback_receipts_contract FOREIGN KEY (provider_operation, contract_version)
    REFERENCES public.provider_operation_contracts(provider_operation, contract_version)
);
CREATE INDEX IF NOT EXISTS idx_provider_callback_receipts_scope_state
  ON public.provider_callback_receipts (tenant_id, organization_id, state, received_at);

CREATE TABLE IF NOT EXISTS public.provider_callback_reconciliations (
  id              uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_id       uuid        NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid,
  receipt_id      uuid        NOT NULL,
  kind            varchar(20) NOT NULL CHECK (kind IN ('CONFLICT', 'LATE', 'OPERATOR')),
  raw_body_sha256 char(64),
  outcome         varchar(20) CHECK (outcome IS NULL OR outcome IN ('RECONCILED', 'REJECTED_LATE')),
  reason          varchar(500),
  actor_id        uuid,
  intent_id       uuid,
  created_at      timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT uq_provider_callback_reconciliations_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT fk_provider_callback_reconciliations_receipt FOREIGN KEY (tenant_id, receipt_id)
    REFERENCES public.provider_callback_receipts(tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT fk_provider_callback_reconciliations_org FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_provider_callback_reconciliations_receipt
  ON public.provider_callback_reconciliations (tenant_id, receipt_id);

CREATE TABLE IF NOT EXISTS public.abuse_budget_counters (
  key_hash     char(64)    NOT NULL,
  window_start timestamptz(6) NOT NULL,
  count        integer     NOT NULL CHECK (count >= 0),
  expires_at   timestamptz(6) NOT NULL,
  tenant_id    uuid REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT abuse_budget_counters_pkey PRIMARY KEY (key_hash, window_start)
);
CREATE INDEX IF NOT EXISTS idx_abuse_budget_counters_expires
  ON public.abuse_budget_counters (expires_at);

CREATE TABLE IF NOT EXISTS public.operation_evidence_links (
  id                      uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  operation_id            varchar(160) NOT NULL,
  link_kind               varchar(20) NOT NULL CHECK (link_kind IN ('requirement', 'acceptance', 'decision', 'implementation', 'evidence', 'signal', 'recovery')),
  evidence_kind           varchar(40) CHECK (
    (link_kind = 'evidence') = (evidence_kind IS NOT NULL)
  ),
  declared_evidence_kinds varchar(40)[] NOT NULL DEFAULT '{}',
  reference               varchar(255) NOT NULL,
  artifact_digest         char(64),
  recorded_at             timestamptz(6) NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_operation_evidence_links_operation
  ON public.operation_evidence_links (operation_id, link_kind);

ALTER TABLE public.provider_operation_contracts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS provider_operation_contracts_deny_direct ON public.provider_operation_contracts;
CREATE POLICY provider_operation_contracts_deny_direct ON public.provider_operation_contracts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.provider_callback_accounts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS provider_callback_accounts_deny_direct ON public.provider_callback_accounts;
CREATE POLICY provider_callback_accounts_deny_direct ON public.provider_callback_accounts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.provider_callback_receipts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS provider_callback_receipts_deny_direct ON public.provider_callback_receipts;
CREATE POLICY provider_callback_receipts_deny_direct ON public.provider_callback_receipts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.provider_callback_reconciliations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS provider_callback_reconciliations_deny_direct ON public.provider_callback_reconciliations;
CREATE POLICY provider_callback_reconciliations_deny_direct ON public.provider_callback_reconciliations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.abuse_budget_counters ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS abuse_budget_counters_deny_direct ON public.abuse_budget_counters;
CREATE POLICY abuse_budget_counters_deny_direct ON public.abuse_budget_counters
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.operation_evidence_links ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS operation_evidence_links_deny_direct ON public.operation_evidence_links;
CREATE POLICY operation_evidence_links_deny_direct ON public.operation_evidence_links
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.provider_operation_contracts FROM anon, authenticated;
REVOKE ALL ON public.provider_callback_accounts FROM anon, authenticated;
REVOKE ALL ON public.provider_callback_receipts FROM anon, authenticated;
REVOKE ALL ON public.provider_callback_reconciliations FROM anon, authenticated;
REVOKE ALL ON public.abuse_budget_counters FROM anon, authenticated;
REVOKE ALL ON public.operation_evidence_links FROM anon, authenticated;

COMMIT;
