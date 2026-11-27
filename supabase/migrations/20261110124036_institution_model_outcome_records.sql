-- BPB-INSTITUTION-MODEL (feature 62) FR-001, FR-002, FR-012: durable records the
-- non-activating policy verdicts in backend/src/institution-model are applied to.
--
-- Expand-only. Every table is tenant- AND school-scoped (tenant_id plus the
-- leaf organization_id, with a composite same-scope foreign key). Nothing here
-- enables an operation or a release: a stored approval, classification or
-- consent is a fact that the service re-evaluates, never a grant by itself.
--
-- RLS is enabled with no policy for anon/authenticated and every grant to those
-- roles is revoked. The backend (service_role, which bypasses RLS) is the only
-- reader/writer and predicates tenant + school explicitly (FR-020).
--
-- Reversible until contract: a rollback drops the four tables and the unique
-- index added below; no existing column is changed.

BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS idx_organizations_tenant_org_identity
  ON public.organizations (tenant_id, id);

-- ---------------------------------------------------------------------------
-- FR-002: source-classified claims. A promotion (requested_status) is stored
-- only when the service's classification verdict allowed it at write time.
-- ---------------------------------------------------------------------------
CREATE TABLE public.institution_source_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  claim_id TEXT NOT NULL,
  source_class TEXT NOT NULL,
  source_trace TEXT[] NOT NULL,
  requested_status TEXT,
  matrix_evidence_ref TEXT,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT institution_source_claims_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT institution_source_claims_org_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT institution_source_claims_class_check
    CHECK (source_class IN ('sketch', 'candidate', 'normative', 'example')),
  CONSTRAINT institution_source_claims_status_check
    CHECK (requested_status IS NULL OR requested_status IN ('implemented', 'approved')),
  CONSTRAINT institution_source_claims_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT institution_source_claims_claim_key
    UNIQUE (tenant_id, organization_id, claim_id)
);

-- ---------------------------------------------------------------------------
-- FR-001: per-outcome approvals. A family-scoped row never approves an outcome.
-- ---------------------------------------------------------------------------
CREATE TABLE public.institution_outcome_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  outcome TEXT NOT NULL,
  scope TEXT NOT NULL,
  status TEXT NOT NULL,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT institution_outcome_approvals_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT institution_outcome_approvals_org_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT institution_outcome_approvals_outcome_check
    CHECK (outcome IN ('registration', 'research', 'transcript', 'exams', 'tvet_competency')),
  CONSTRAINT institution_outcome_approvals_scope_check
    CHECK (scope IN ('outcome', 'family')),
  CONSTRAINT institution_outcome_approvals_status_check
    CHECK (status IN ('approved', 'revoked')),
  CONSTRAINT institution_outcome_approvals_intent_key UNIQUE (tenant_id, intent_id)
);
CREATE INDEX institution_outcome_approvals_scope_idx
  ON public.institution_outcome_approvals (tenant_id, organization_id, outcome);

-- ---------------------------------------------------------------------------
-- FR-012: current consent and recipient facts for a subject, read again at
-- dispatch. A subject with no row has no consent.
-- ---------------------------------------------------------------------------
CREATE TABLE public.institution_message_consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  subject_id UUID NOT NULL,
  purpose_id TEXT NOT NULL,
  channel TEXT NOT NULL,
  consent_granted BOOLEAN NOT NULL,
  purpose_enabled BOOLEAN NOT NULL,
  channel_enabled BOOLEAN NOT NULL,
  current_recipient_id UUID,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT institution_message_consents_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT institution_message_consents_org_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT institution_message_consents_subject_key
    UNIQUE (tenant_id, organization_id, subject_id, purpose_id, channel)
);

-- ---------------------------------------------------------------------------
-- FR-012: queued thank-you messages. Dispatch re-reads consent and recipient;
-- the queued snapshot here never authorises a send on its own.
-- ---------------------------------------------------------------------------
CREATE TABLE public.institution_thank_you_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  subject_id UUID NOT NULL,
  queued_recipient_id UUID NOT NULL,
  purpose_id TEXT NOT NULL,
  channel TEXT NOT NULL,
  body_fields TEXT[] NOT NULL DEFAULT '{}',
  necessity_approved BOOLEAN NOT NULL DEFAULT false,
  delivery_mode TEXT NOT NULL,
  claims_provider_confirmation BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'queued',
  refusal TEXT,
  sandbox_receipt_ref TEXT,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  dispatched_at TIMESTAMPTZ,
  CONSTRAINT institution_thank_you_messages_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT institution_thank_you_messages_org_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT institution_thank_you_messages_mode_check
    CHECK (delivery_mode IN ('provider', 'manual_receipt')),
  CONSTRAINT institution_thank_you_messages_status_check
    CHECK (status IN ('queued', 'sent_sandbox', 'recorded_manual', 'refused')),
  CONSTRAINT institution_thank_you_messages_intent_key UNIQUE (tenant_id, intent_id)
);

ALTER TABLE public.institution_source_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.institution_outcome_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.institution_message_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.institution_thank_you_messages ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.institution_source_claims FROM anon, authenticated;
REVOKE ALL ON TABLE public.institution_outcome_approvals FROM anon, authenticated;
REVOKE ALL ON TABLE public.institution_message_consents FROM anon, authenticated;
REVOKE ALL ON TABLE public.institution_thank_you_messages FROM anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.institution_source_claims TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.institution_outcome_approvals TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.institution_message_consents TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.institution_thank_you_messages TO service_role;

COMMIT;
