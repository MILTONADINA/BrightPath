-- BP-SAAS-ACTIVATE-001 (feature 36 FR-006; list A row 3): an approved offer
-- carries the entitlement end date that activation copies into
-- tenant_subscription.current_period_end.
--
-- OWNER_DECISIONS_2026-10-07.md:2541 (J-G1): "No tenant_subscription row exists
-- until BP-SAAS-ACTIVATE-001 creates it with the end date: SubscriptionGuard
-- reads tenant_subscription (absent means 402)". The decided value of that date
-- (entitlement expiry 2027-06-30, LB-06-F05) is a term of the agreement, but no
-- owner decision or feature spec says whether it is stored as an offer term, an
-- activation input or the offer's valid_to. The CTO's delegated rule
-- (2026-11-28) is deny by default: activation requires the offer to carry an
-- explicit entitlement term and refuses an offer without one. This migration
-- adds that term as a nullable column; NULL means "no term", which activation
-- refuses. Nothing is backfilled: an existing offer stays unactivatable until a
-- new version that names its term is approved.
--
-- commercial_offers keeps its scope (tenant_id NOT NULL, class (a) since
-- 20261118160001), its RLS (enabled, restrictive deny-direct for anon and
-- authenticated) and its immutability trigger: commercial_offers_immutable_guard
-- compares whole rows through to_jsonb, so the new column is frozen on an
-- approved offer without any change to the function. ADD COLUMN fires no row
-- trigger.
--
-- Forward recovery: additive. Reversal is a new migration that drops the
-- constraint commercial_offers_entitlement_term and the column
-- entitlement_ends_at; activation then refuses every offer (deny by default)
-- until the column returns, and the values written to it since apply are lost
-- by the drop, so export them first if they must be kept.
BEGIN;

ALTER TABLE public.commercial_offers
  ADD COLUMN IF NOT EXISTS entitlement_ends_at timestamptz NULL;

COMMENT ON COLUMN public.commercial_offers.entitlement_ends_at IS
  'BP-SAAS-ACTIVATE-001: entitlement end copied to tenant_subscription.current_period_end on activation; NULL is no term and is refused';

-- The entitlement cannot end before the offer can first be accepted.
ALTER TABLE public.commercial_offers
  DROP CONSTRAINT IF EXISTS commercial_offers_entitlement_term;
ALTER TABLE public.commercial_offers
  ADD CONSTRAINT commercial_offers_entitlement_term CHECK (
    entitlement_ends_at IS NULL OR entitlement_ends_at > valid_from
  );

COMMIT;
