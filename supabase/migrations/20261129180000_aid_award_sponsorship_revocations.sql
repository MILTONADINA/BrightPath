-- Feature 18 FR-016 (BP-AID-CREDIT-001): a wrong sponsor link can be revoked.
--
-- aid_award_sponsorships is append-only and has no correction, so an award
-- linked to the wrong sponsor relationship stayed readable by that sponsor. One
-- row here revokes ONE link: the tenant, the ADR-006 leaf school, the link, the
-- actor who revoked it, the caller's intent id and request digest, and when. It
-- has the shape of finance_plan_referral_revocations and, like it, is its own
-- appended fact: the link row is never updated, so the revoked time is the time
-- of the revocation row. At most one revocation exists per link. The composite
-- foreign key keeps the revocation in its link's own tenant and school; the
-- scope key it references is added to the link table below (a UNIQUE constraint
-- on columns that are already unique together with the primary key, so no row
-- can violate it and no data changes).
--
-- The row carries no amount, balance or ledger reference: revoking a link
-- changes no credit, no award amount and no invoice. Every sponsor read then
-- excludes a link that has a revocation, so a revoked link never admits a read.
-- A revoked link is not re-linked: the pair key on the link table still holds,
-- so the correct sponsor is linked by its own relationship.
--
-- RLS is enabled with an explicit deny-direct policy for anon and
-- authenticated: the table is reachable only through the NestJS service_role
-- path, whose queries carry explicit tenant and school predicates (service_role
-- bypasses RLS). UPDATE, DELETE and TRUNCATE are refused by the feature's
-- existing raising function.
--
-- Additive and dark: no route is admitted (FR-005) and no role holds the
-- capability; nothing is backfilled.
--
-- history: aid_award_sponsorship_revocations=financial
-- Restore path: additive. Every object in this file is new except the one added constraint.
--   Reversal is a new migration that drops, in this order, the triggers
--   aid_award_sponsorship_revocations_no_truncate and aid_award_sponsorship_revocations_append_only,
--   then the table aid_award_sponsorship_revocations, then the constraint
--   aid_award_sponsorships_scope_key from aid_award_sponsorships. It does not drop the function
--   finance_adjustments_reject_mutation(), which earlier migrations own.
--   Rows written to the table since apply are lost by the removal, so export them first if they
--   must be kept; without them every revoked link would be readable again, so do not drop it
--   while any revocation is still meant to hold.
BEGIN;

ALTER TABLE public.aid_award_sponsorships
  ADD CONSTRAINT aid_award_sponsorships_scope_key UNIQUE (id, tenant_id, organization_id);

CREATE TABLE public.aid_award_sponsorship_revocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  sponsorship_id uuid NOT NULL,
  revoked_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest char(64) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT aid_award_sponsorship_revocations_sponsorship_fkey FOREIGN KEY (sponsorship_id, tenant_id, organization_id)
    REFERENCES public.aid_award_sponsorships (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT aid_award_sponsorship_revocations_sponsorship_key UNIQUE (sponsorship_id),
  CONSTRAINT aid_award_sponsorship_revocations_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX idx_aid_award_sponsorship_revocations_link ON public.aid_award_sponsorship_revocations (tenant_id, organization_id, sponsorship_id);

ALTER TABLE public.aid_award_sponsorship_revocations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.aid_award_sponsorship_revocations FROM anon, authenticated;
CREATE POLICY aid_award_sponsorship_revocations_deny_direct ON public.aid_award_sponsorship_revocations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE TRIGGER aid_award_sponsorship_revocations_append_only
  BEFORE UPDATE OR DELETE ON public.aid_award_sponsorship_revocations
  FOR EACH ROW EXECUTE FUNCTION public.finance_adjustments_reject_mutation();

CREATE TRIGGER aid_award_sponsorship_revocations_no_truncate
  BEFORE TRUNCATE ON public.aid_award_sponsorship_revocations
  FOR EACH STATEMENT EXECUTE FUNCTION public.finance_adjustments_reject_mutation();

COMMIT;
