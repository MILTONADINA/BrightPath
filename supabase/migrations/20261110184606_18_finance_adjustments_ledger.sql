-- Feature 18 finance adjustments (features/feature-18-finance-adjustments.md).
--
-- Adds the append-only ledger, policy, plan, export and aid fact tables. Every
-- row carries tenant_id and the ADR-006 leaf organization_id (NOT NULL), with
-- composite same-scope foreign keys between feature tables. Money is integer
-- minor units with an explicit ISO 4217 currency; no currency default exists.
--
-- RLS is enabled on every table with an explicit deny-direct policy for anon
-- and authenticated: these tables are reachable only through the NestJS
-- service_role path, whose queries carry explicit tenant and school
-- predicates. Fact tables reject UPDATE and DELETE at the database level;
-- finance_exports allows only the revocation UPDATE and rejects DELETE.
--
-- Additive and dark: no route is admitted (FR-005), no backfill runs here and
-- no legacy table is changed. Rollback: drop the tables in reverse order.
BEGIN;

CREATE OR REPLACE FUNCTION public.finance_adjustments_reject_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'finance adjustment facts are append-only (%)', TG_TABLE_NAME
    USING ERRCODE = 'P0001';
END;
$$;

CREATE TABLE public.ledger_settlements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  kind varchar(10) NOT NULL CHECK (kind IN ('cash', 'bank')),
  reference_namespace varchar(20) NOT NULL,
  reference varchar(64) NOT NULL CHECK (length(reference) > 0),
  student_id uuid NOT NULL,
  payer_ref uuid NOT NULL,
  captured_on date NOT NULL,
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  custody_evidence_ref varchar(200) NOT NULL CHECK (length(custody_evidence_ref) > 0),
  custody_holder_id uuid NOT NULL,
  proposed_obligation_id uuid,
  recorded_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest char(64) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT ledger_settlements_namespace_check CHECK (
    (kind = 'cash' AND reference_namespace = 'cash_receipt')
    OR (kind = 'bank' AND reference_namespace = 'bank_reference')),
  CONSTRAINT ledger_settlements_reference_key UNIQUE (tenant_id, kind, reference),
  CONSTRAINT ledger_settlements_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT ledger_settlements_scope_key UNIQUE (id, tenant_id, organization_id)
);

CREATE TABLE public.ledger_corrections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  source_kind varchar(20) NOT NULL CHECK (source_kind = 'settlement'),
  source_id uuid NOT NULL,
  prior_correction_id uuid,
  kind varchar(20) NOT NULL CHECK (kind IN ('reversal', 'refund', 'credit', 'waiver', 'write_off')),
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  base_version integer NOT NULL CHECK (base_version >= 0),
  reason varchar(500) NOT NULL,
  evidence_ref varchar(200) NOT NULL,
  destination_ref varchar(200),
  payer_ref uuid NOT NULL,
  student_id uuid NOT NULL,
  prepared_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest char(64) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT ledger_corrections_refund_destination_check CHECK (kind <> 'refund' OR destination_ref IS NOT NULL),
  CONSTRAINT ledger_corrections_source_fkey FOREIGN KEY (source_id, tenant_id, organization_id)
    REFERENCES public.ledger_settlements (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT ledger_corrections_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT ledger_corrections_scope_key UNIQUE (id, tenant_id, organization_id)
);

CREATE TABLE public.ledger_correction_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  correction_id uuid NOT NULL UNIQUE,
  decision varchar(10) NOT NULL CHECK (decision IN ('approved', 'refused')),
  decided_by uuid NOT NULL,
  note varchar(500),
  intent_id uuid NOT NULL,
  request_digest char(64) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT ledger_correction_decisions_correction_fkey FOREIGN KEY (correction_id, tenant_id, organization_id)
    REFERENCES public.ledger_corrections (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT ledger_correction_decisions_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE TABLE public.finance_approval_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  version integer NOT NULL CHECK (version > 0),
  single_approver_limit_minor bigint NOT NULL CHECK (single_approver_limit_minor >= 0),
  aggregation_window_days integer NOT NULL CHECK (aggregation_window_days BETWEEN 1 AND 366),
  effective_from timestamptz(6) NOT NULL,
  policy_source_ref varchar(500) NOT NULL,
  prepared_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest char(64) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT finance_approval_policies_version_key UNIQUE (tenant_id, organization_id, currency, version),
  CONSTRAINT finance_approval_policies_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT finance_approval_policies_scope_key UNIQUE (id, tenant_id, organization_id)
);

CREATE TABLE public.finance_approval_policy_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  policy_id uuid NOT NULL UNIQUE,
  approved_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest char(64) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT finance_approval_policy_approvals_policy_fkey FOREIGN KEY (policy_id, tenant_id, organization_id)
    REFERENCES public.finance_approval_policies (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT finance_approval_policy_approvals_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE TABLE public.finance_collection_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  action_kind varchar(30) NOT NULL CHECK (action_kind IN ('reminder', 'penalty', 'collection', 'write_off', 'automatic_allocation')),
  version integer NOT NULL CHECK (version > 0),
  basis_ref varchar(500) NOT NULL,
  notice_ref varchar(500) NOT NULL,
  hardship_ref varchar(500) NOT NULL,
  dispute_ref varchar(500) NOT NULL,
  cost_ref varchar(500) NOT NULL,
  prepared_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest char(64) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT finance_collection_policies_version_key UNIQUE (tenant_id, organization_id, action_kind, version),
  CONSTRAINT finance_collection_policies_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE TABLE public.finance_plan_agreements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  student_id uuid NOT NULL,
  payer_ref uuid NOT NULL,
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  total_minor bigint NOT NULL CHECK (total_minor > 0),
  installments jsonb NOT NULL CHECK (jsonb_typeof(installments) = 'array'),
  supersedes_id uuid UNIQUE,
  proposed_by uuid NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT finance_plan_agreements_scope_key UNIQUE (id, tenant_id, organization_id),
  CONSTRAINT finance_plan_agreements_supersedes_fkey FOREIGN KEY (supersedes_id, tenant_id, organization_id)
    REFERENCES public.finance_plan_agreements (id, tenant_id, organization_id) ON DELETE RESTRICT
);

CREATE TABLE public.finance_plan_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  agreement_id uuid NOT NULL,
  event varchar(30) NOT NULL CHECK (event IN ('proposed', 'accepted', 'missed_installment', 'renegotiated')),
  actor_id uuid NOT NULL,
  detail jsonb,
  intent_id uuid,
  request_digest char(64) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT finance_plan_events_agreement_fkey FOREIGN KEY (agreement_id, tenant_id, organization_id)
    REFERENCES public.finance_plan_agreements (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT finance_plan_events_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE TABLE public.finance_exports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  kind varchar(30) NOT NULL CHECK (kind IN ('settlements')),
  as_of timestamptz(6) NOT NULL,
  cohort_digest char(64) NOT NULL,
  row_count integer NOT NULL CHECK (row_count >= 0),
  purpose varchar(200) NOT NULL,
  snapshot jsonb NOT NULL,
  download_expires_at timestamptz(6) NOT NULL,
  revoked_at timestamptz(6),
  revoked_by uuid,
  created_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest char(64) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT finance_exports_revocation_check CHECK ((revoked_at IS NULL) = (revoked_by IS NULL)),
  CONSTRAINT finance_exports_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE TABLE public.aid_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  version integer NOT NULL CHECK (version > 0),
  name varchar(200) NOT NULL,
  supersedes_id uuid UNIQUE,
  eligibility_ref varchar(500) NOT NULL,
  prohibited_proxies jsonb NOT NULL CHECK (jsonb_typeof(prohibited_proxies) = 'array'),
  appeal_policy_ref varchar(500) NOT NULL,
  appeal_window_days integer NOT NULL CHECK (appeal_window_days BETWEEN 1 AND 365),
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  budget_minor bigint NOT NULL CHECK (budget_minor >= 0),
  applications_open_from timestamptz(6) NOT NULL,
  applications_close_at timestamptz(6) NOT NULL,
  published_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest char(64) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT aid_policies_window_check CHECK (applications_close_at > applications_open_from),
  CONSTRAINT aid_policies_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT aid_policies_scope_key UNIQUE (id, tenant_id, organization_id),
  CONSTRAINT aid_policies_supersedes_fkey FOREIGN KEY (supersedes_id, tenant_id, organization_id)
    REFERENCES public.aid_policies (id, tenant_id, organization_id) ON DELETE RESTRICT
);

CREATE TABLE public.aid_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  policy_id uuid NOT NULL,
  student_id uuid NOT NULL,
  submitted_by uuid NOT NULL,
  evidence_refs jsonb NOT NULL CHECK (jsonb_typeof(evidence_refs) = 'array'),
  conflicted_reviewer_ids jsonb NOT NULL CHECK (jsonb_typeof(conflicted_reviewer_ids) = 'array'),
  intent_id uuid NOT NULL,
  request_digest char(64) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT aid_applications_policy_fkey FOREIGN KEY (policy_id, tenant_id, organization_id)
    REFERENCES public.aid_policies (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT aid_applications_one_per_learner_key UNIQUE (tenant_id, policy_id, student_id),
  CONSTRAINT aid_applications_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT aid_applications_scope_key UNIQUE (id, tenant_id, organization_id)
);

CREATE TABLE public.aid_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  application_id uuid NOT NULL UNIQUE,
  policy_id uuid NOT NULL,
  outcome varchar(10) NOT NULL CHECK (outcome IN ('award', 'decline')),
  award_minor bigint NOT NULL CHECK (award_minor >= 0),
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  reason varchar(1000) NOT NULL,
  notice_ref varchar(200) NOT NULL,
  decided_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest char(64) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT aid_decisions_outcome_amount_check CHECK ((outcome = 'award') = (award_minor > 0)),
  CONSTRAINT aid_decisions_application_fkey FOREIGN KEY (application_id, tenant_id, organization_id)
    REFERENCES public.aid_applications (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT aid_decisions_policy_fkey FOREIGN KEY (policy_id, tenant_id, organization_id)
    REFERENCES public.aid_policies (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT aid_decisions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT aid_decisions_scope_key UNIQUE (id, tenant_id, organization_id)
);

CREATE TABLE public.aid_credits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  decision_id uuid NOT NULL,
  obligation_id uuid NOT NULL,
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  applied_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest char(64) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT aid_credits_decision_fkey FOREIGN KEY (decision_id, tenant_id, organization_id)
    REFERENCES public.aid_decisions (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT aid_credits_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE TABLE public.aid_appeals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  decision_id uuid NOT NULL,
  submitted_by uuid NOT NULL,
  grounds varchar(2000) NOT NULL,
  evidence_refs jsonb NOT NULL CHECK (jsonb_typeof(evidence_refs) = 'array'),
  intent_id uuid NOT NULL,
  request_digest char(64) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT aid_appeals_decision_fkey FOREIGN KEY (decision_id, tenant_id, organization_id)
    REFERENCES public.aid_decisions (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT aid_appeals_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT aid_appeals_scope_key UNIQUE (id, tenant_id, organization_id)
);

CREATE TABLE public.aid_appeal_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  appeal_id uuid NOT NULL UNIQUE,
  outcome varchar(12) NOT NULL CHECK (outcome IN ('upheld', 'overturned')),
  reason varchar(1000) NOT NULL,
  decided_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest char(64) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT aid_appeal_decisions_appeal_fkey FOREIGN KEY (appeal_id, tenant_id, organization_id)
    REFERENCES public.aid_appeals (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT aid_appeal_decisions_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX idx_ledger_settlements_scope_created ON public.ledger_settlements (tenant_id, organization_id, created_at);
CREATE INDEX idx_ledger_settlements_payer ON public.ledger_settlements (tenant_id, organization_id, payer_ref);
CREATE INDEX idx_ledger_corrections_source ON public.ledger_corrections (tenant_id, organization_id, source_id);
CREATE INDEX idx_ledger_corrections_payer ON public.ledger_corrections (tenant_id, organization_id, payer_ref, currency);
CREATE INDEX idx_finance_plan_agreements_student ON public.finance_plan_agreements (tenant_id, organization_id, student_id);
CREATE INDEX idx_finance_plan_events_agreement ON public.finance_plan_events (tenant_id, organization_id, agreement_id, created_at);
CREATE INDEX idx_aid_decisions_policy ON public.aid_decisions (tenant_id, organization_id, policy_id);
CREATE INDEX idx_aid_credits_decision ON public.aid_credits (tenant_id, organization_id, decision_id);

ALTER TABLE public.ledger_settlements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ledger_settlements FROM anon, authenticated;
CREATE POLICY ledger_settlements_deny_direct ON public.ledger_settlements
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.ledger_corrections ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ledger_corrections FROM anon, authenticated;
CREATE POLICY ledger_corrections_deny_direct ON public.ledger_corrections
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.ledger_correction_decisions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ledger_correction_decisions FROM anon, authenticated;
CREATE POLICY ledger_correction_decisions_deny_direct ON public.ledger_correction_decisions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.finance_approval_policies ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.finance_approval_policies FROM anon, authenticated;
CREATE POLICY finance_approval_policies_deny_direct ON public.finance_approval_policies
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.finance_approval_policy_approvals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.finance_approval_policy_approvals FROM anon, authenticated;
CREATE POLICY finance_approval_policy_approvals_deny_direct ON public.finance_approval_policy_approvals
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.finance_collection_policies ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.finance_collection_policies FROM anon, authenticated;
CREATE POLICY finance_collection_policies_deny_direct ON public.finance_collection_policies
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.finance_plan_agreements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.finance_plan_agreements FROM anon, authenticated;
CREATE POLICY finance_plan_agreements_deny_direct ON public.finance_plan_agreements
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.finance_plan_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.finance_plan_events FROM anon, authenticated;
CREATE POLICY finance_plan_events_deny_direct ON public.finance_plan_events
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.finance_exports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.finance_exports FROM anon, authenticated;
CREATE POLICY finance_exports_deny_direct ON public.finance_exports
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.aid_policies ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.aid_policies FROM anon, authenticated;
CREATE POLICY aid_policies_deny_direct ON public.aid_policies
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.aid_applications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.aid_applications FROM anon, authenticated;
CREATE POLICY aid_applications_deny_direct ON public.aid_applications
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.aid_decisions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.aid_decisions FROM anon, authenticated;
CREATE POLICY aid_decisions_deny_direct ON public.aid_decisions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.aid_credits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.aid_credits FROM anon, authenticated;
CREATE POLICY aid_credits_deny_direct ON public.aid_credits
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.aid_appeals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.aid_appeals FROM anon, authenticated;
CREATE POLICY aid_appeals_deny_direct ON public.aid_appeals
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.aid_appeal_decisions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.aid_appeal_decisions FROM anon, authenticated;
CREATE POLICY aid_appeal_decisions_deny_direct ON public.aid_appeal_decisions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE TRIGGER ledger_settlements_append_only
  BEFORE UPDATE OR DELETE ON public.ledger_settlements
  FOR EACH ROW EXECUTE FUNCTION public.finance_adjustments_reject_mutation();

CREATE TRIGGER ledger_corrections_append_only
  BEFORE UPDATE OR DELETE ON public.ledger_corrections
  FOR EACH ROW EXECUTE FUNCTION public.finance_adjustments_reject_mutation();

CREATE TRIGGER ledger_correction_decisions_append_only
  BEFORE UPDATE OR DELETE ON public.ledger_correction_decisions
  FOR EACH ROW EXECUTE FUNCTION public.finance_adjustments_reject_mutation();

CREATE TRIGGER finance_approval_policies_append_only
  BEFORE UPDATE OR DELETE ON public.finance_approval_policies
  FOR EACH ROW EXECUTE FUNCTION public.finance_adjustments_reject_mutation();

CREATE TRIGGER finance_approval_policy_approvals_append_only
  BEFORE UPDATE OR DELETE ON public.finance_approval_policy_approvals
  FOR EACH ROW EXECUTE FUNCTION public.finance_adjustments_reject_mutation();

CREATE TRIGGER finance_collection_policies_append_only
  BEFORE UPDATE OR DELETE ON public.finance_collection_policies
  FOR EACH ROW EXECUTE FUNCTION public.finance_adjustments_reject_mutation();

CREATE TRIGGER finance_plan_agreements_append_only
  BEFORE UPDATE OR DELETE ON public.finance_plan_agreements
  FOR EACH ROW EXECUTE FUNCTION public.finance_adjustments_reject_mutation();

CREATE TRIGGER finance_plan_events_append_only
  BEFORE UPDATE OR DELETE ON public.finance_plan_events
  FOR EACH ROW EXECUTE FUNCTION public.finance_adjustments_reject_mutation();

CREATE TRIGGER aid_policies_append_only
  BEFORE UPDATE OR DELETE ON public.aid_policies
  FOR EACH ROW EXECUTE FUNCTION public.finance_adjustments_reject_mutation();

CREATE TRIGGER aid_applications_append_only
  BEFORE UPDATE OR DELETE ON public.aid_applications
  FOR EACH ROW EXECUTE FUNCTION public.finance_adjustments_reject_mutation();

CREATE TRIGGER aid_decisions_append_only
  BEFORE UPDATE OR DELETE ON public.aid_decisions
  FOR EACH ROW EXECUTE FUNCTION public.finance_adjustments_reject_mutation();

CREATE TRIGGER aid_credits_append_only
  BEFORE UPDATE OR DELETE ON public.aid_credits
  FOR EACH ROW EXECUTE FUNCTION public.finance_adjustments_reject_mutation();

CREATE TRIGGER aid_appeals_append_only
  BEFORE UPDATE OR DELETE ON public.aid_appeals
  FOR EACH ROW EXECUTE FUNCTION public.finance_adjustments_reject_mutation();

CREATE TRIGGER aid_appeal_decisions_append_only
  BEFORE UPDATE OR DELETE ON public.aid_appeal_decisions
  FOR EACH ROW EXECUTE FUNCTION public.finance_adjustments_reject_mutation();

CREATE TRIGGER finance_exports_no_delete
  BEFORE DELETE ON public.finance_exports
  FOR EACH ROW EXECUTE FUNCTION public.finance_adjustments_reject_mutation();

COMMIT;
