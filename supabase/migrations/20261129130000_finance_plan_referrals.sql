-- Feature 18 FR-026 (BP-FINANCE-PAYMENT-PLAN-001): a support or aid referral
-- made from a payment-plan case.
--
-- One referral fact names the tenant, the ADR-006 leaf school, the plan, the
-- purpose (a closed set), the one recipient actor, the capability that allowed
-- the referral and the actor who authorised it, and the caller's intent id. A
-- revocation is its own appended fact, one per referral, so no row is ever
-- updated: the referral's revoked time is the time of its revocation fact.
-- Neither table has a column for payer, family, balance, terms or installment
-- data; the recipient's projection is an explicit allowlist in the backend.
-- Neither table references, nor changes, finance_plan_agreements or
-- finance_plan_events: a referral and its revocation never alter the agreed
-- plan history, and no table that gates a learner's school access is touched.
--
-- RLS is enabled on both tables with an explicit deny-direct policy for anon
-- and authenticated: they are reachable only through the NestJS service_role
-- path, whose queries carry explicit tenant, school and recipient predicates
-- (service_role bypasses RLS). UPDATE, DELETE and TRUNCATE are refused by the
-- feature's existing raising function.
--
-- Additive and dark: no route is admitted (FR-005) and nothing is backfilled.
--
-- history: finance_plan_referrals=financial, finance_plan_referral_revocations=financial
-- Restore path: additive. Every object in this file is new and nothing that existed before it is
--   altered.
--   Reversal is a new migration that drops, in this order, the triggers
--   finance_plan_referral_revocations_no_truncate, finance_plan_referral_revocations_append_only,
--   finance_plan_referrals_no_truncate and finance_plan_referrals_append_only, then the tables
--   finance_plan_referral_revocations and finance_plan_referrals. It does not drop the function
--   finance_adjustments_reject_mutation(), which earlier migrations own.
--   Rows written to these tables since apply are lost by the removal, so export them first if they
--   must be kept.
BEGIN;

CREATE TABLE public.finance_plan_referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  agreement_id uuid NOT NULL,
  purpose varchar(10) NOT NULL CHECK (purpose IN ('support', 'aid')),
  recipient_id uuid NOT NULL,
  authority_capability varchar(60) NOT NULL,
  authorised_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest char(64) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT finance_plan_referrals_agreement_fkey FOREIGN KEY (agreement_id, tenant_id, organization_id)
    REFERENCES public.finance_plan_agreements (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT finance_plan_referrals_recipient_check CHECK (recipient_id <> authorised_by),
  CONSTRAINT finance_plan_referrals_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT finance_plan_referrals_scope_key UNIQUE (id, tenant_id, organization_id)
);

CREATE TABLE public.finance_plan_referral_revocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  referral_id uuid NOT NULL,
  revoked_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest char(64) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT finance_plan_referral_revocations_referral_fkey FOREIGN KEY (referral_id, tenant_id, organization_id)
    REFERENCES public.finance_plan_referrals (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT finance_plan_referral_revocations_referral_key UNIQUE (referral_id),
  CONSTRAINT finance_plan_referral_revocations_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX idx_finance_plan_referrals_agreement ON public.finance_plan_referrals (tenant_id, organization_id, agreement_id, created_at);
CREATE INDEX idx_finance_plan_referrals_recipient ON public.finance_plan_referrals (tenant_id, organization_id, recipient_id);
CREATE INDEX idx_finance_plan_referral_revocations_referral ON public.finance_plan_referral_revocations (tenant_id, organization_id, referral_id);

ALTER TABLE public.finance_plan_referrals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.finance_plan_referrals FROM anon, authenticated;
CREATE POLICY finance_plan_referrals_deny_direct ON public.finance_plan_referrals
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.finance_plan_referral_revocations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.finance_plan_referral_revocations FROM anon, authenticated;
CREATE POLICY finance_plan_referral_revocations_deny_direct ON public.finance_plan_referral_revocations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE TRIGGER finance_plan_referrals_append_only
  BEFORE UPDATE OR DELETE ON public.finance_plan_referrals
  FOR EACH ROW EXECUTE FUNCTION public.finance_adjustments_reject_mutation();

CREATE TRIGGER finance_plan_referrals_no_truncate
  BEFORE TRUNCATE ON public.finance_plan_referrals
  FOR EACH STATEMENT EXECUTE FUNCTION public.finance_adjustments_reject_mutation();

CREATE TRIGGER finance_plan_referral_revocations_append_only
  BEFORE UPDATE OR DELETE ON public.finance_plan_referral_revocations
  FOR EACH ROW EXECUTE FUNCTION public.finance_adjustments_reject_mutation();

CREATE TRIGGER finance_plan_referral_revocations_no_truncate
  BEFORE TRUNCATE ON public.finance_plan_referral_revocations
  FOR EACH STATEMENT EXECUTE FUNCTION public.finance_adjustments_reject_mutation();

COMMIT;
