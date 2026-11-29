-- Feature 18 FR-016 (BP-AID-CREDIT-001): which sponsor relationship funded which aid award.
--
-- Before this file no record linked a sponsor to the award it funded, so a read
-- admitted by a learner-level sponsor relationship let two sponsors of one
-- learner see each other's credits. One row here ties ONE award (an aid_decisions
-- row) to ONE Feature 21 sponsor relationship (a learner_relationships row) in
-- the same tenant and the same ADR-006 leaf school, with the actor who recorded
-- the link, when, and the caller's intent id. An award with no row here is shown
-- to no sponsor; every award that exists today has none.
--
-- The row carries no amount, balance or ledger reference and is never updated:
-- recording or reading a link changes no credit, no award amount and no
-- invoice. The composite foreign keys keep the award and the relationship in
-- the row's own tenant and school. That the relationship is a sponsor-purpose
-- relationship of the award's learner is checked by the backend before the
-- insert (a foreign key cannot join aid_applications), so it is a service
-- check, not a database constraint.
--
-- RLS is enabled with an explicit deny-direct policy for anon and
-- authenticated: the table is reachable only through the NestJS service_role
-- path, whose queries carry explicit tenant, school and relationship
-- predicates (service_role bypasses RLS). UPDATE, DELETE and TRUNCATE are
-- refused by the feature's existing raising function.
--
-- Additive and dark: no route is admitted (FR-005) and nothing is backfilled.
--
-- history: aid_award_sponsorships=financial
-- Restore path: additive. Every object in this file is new and nothing that existed before it is
--   altered.
--   Reversal is a new migration that drops the triggers aid_award_sponsorships_no_truncate and
--   aid_award_sponsorships_append_only, then the table aid_award_sponsorships. It does not drop the
--   function finance_adjustments_reject_mutation(), which earlier migrations own.
--   Rows written to the table since apply are lost by the removal, so export them first if they
--   must be kept; without them every sponsor read answers empty (fail closed), never wider.
BEGIN;

CREATE TABLE public.aid_award_sponsorships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  award_id uuid NOT NULL,
  sponsor_relationship_id uuid NOT NULL,
  created_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest char(64) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT aid_award_sponsorships_award_fkey FOREIGN KEY (award_id, tenant_id, organization_id)
    REFERENCES public.aid_decisions (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT aid_award_sponsorships_relationship_fkey FOREIGN KEY (tenant_id, organization_id, sponsor_relationship_id)
    REFERENCES public.learner_relationships (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT aid_award_sponsorships_pair_key UNIQUE (award_id, sponsor_relationship_id),
  CONSTRAINT aid_award_sponsorships_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX idx_aid_award_sponsorships_relationship ON public.aid_award_sponsorships (tenant_id, organization_id, sponsor_relationship_id);
CREATE INDEX idx_aid_award_sponsorships_award ON public.aid_award_sponsorships (tenant_id, organization_id, award_id);

ALTER TABLE public.aid_award_sponsorships ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.aid_award_sponsorships FROM anon, authenticated;
CREATE POLICY aid_award_sponsorships_deny_direct ON public.aid_award_sponsorships
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE TRIGGER aid_award_sponsorships_append_only
  BEFORE UPDATE OR DELETE ON public.aid_award_sponsorships
  FOR EACH ROW EXECUTE FUNCTION public.finance_adjustments_reject_mutation();

CREATE TRIGGER aid_award_sponsorships_no_truncate
  BEFORE TRUNCATE ON public.aid_award_sponsorships
  FOR EACH STATEMENT EXECUTE FUNCTION public.finance_adjustments_reject_mutation();

COMMIT;
