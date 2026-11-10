-- feature-36 FR-006, FR-008, FR-009, FR-012 and O-36-1 (BP-SAAS-ACTIVATE-001,
-- BP-SAAS-CATALOG-001, BP-SAAS-TRIAL-001).
--
-- Control-plane tables for subscription activation terms:
--   commercial_offers            approved, versioned plan/price/tax/cohort terms.
--                                Closed catalogue class (platform-global, no
--                                tenant_id); operator-written only. Immutable once
--                                approved. No default row exists.
--   controlled_release_agreements  tenant-scoped record of a manual no-charge
--                                controlled-release agreement (O-36-1). The only
--                                activation basis that needs no collection outcome.
--   tenant_subscription_terms    the terms an activation was made from. Written
--                                only by the activation operation, never by a client.
--
-- The free-plan default on plan_catalog.monthly_price_cents is left in place by
-- this migration; removing it is a contract step tracked separately.
BEGIN;

CREATE TABLE IF NOT EXISTS public.commercial_offers (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id         uuid NOT NULL REFERENCES public.plan_catalog(id) ON DELETE RESTRICT,
  version         integer NOT NULL CHECK (version >= 1),
  country_code    char(2) NOT NULL CHECK (country_code ~ '^[A-Z]{2}$'),
  currency        char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  price_minor     integer NOT NULL CHECK (price_minor >= 0),
  tax_code        text NOT NULL CHECK (btrim(tax_code) <> ''),
  cohort          text NOT NULL CHECK (btrim(cohort) <> ''),
  author_id       uuid NOT NULL,
  approved_by     uuid,
  approved_at     timestamptz,
  valid_from      timestamptz NOT NULL,
  valid_to        timestamptz NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT commercial_offers_window_ck CHECK (valid_to > valid_from),
  -- Approval is a second person's act (O-36-6): approved means approver is set
  -- and differs from the author.
  CONSTRAINT commercial_offers_approval_ck CHECK (
    (approved_by IS NULL AND approved_at IS NULL)
    OR (approved_by IS NOT NULL AND approved_at IS NOT NULL AND approved_by <> author_id)
  ),
  CONSTRAINT commercial_offers_version_key UNIQUE (plan_id, version, country_code, currency, cohort)
);

-- Immutable once approved: an approved offer row cannot change or be deleted.
CREATE OR REPLACE FUNCTION public.commercial_offers_immutable_once_approved()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.approved_at IS NOT NULL THEN
      RAISE EXCEPTION 'approved commercial offer % is immutable', OLD.id;
    END IF;
    RETURN OLD;
  END IF;
  IF OLD.approved_at IS NOT NULL THEN
    RAISE EXCEPTION 'approved commercial offer % is immutable', OLD.id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS commercial_offers_immutable_trg ON public.commercial_offers;
CREATE TRIGGER commercial_offers_immutable_trg
  BEFORE UPDATE OR DELETE ON public.commercial_offers
  FOR EACH ROW EXECUTE FUNCTION public.commercial_offers_immutable_once_approved();

CREATE TABLE IF NOT EXISTS public.controlled_release_agreements (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  plan_id         uuid NOT NULL REFERENCES public.plan_catalog(id) ON DELETE RESTRICT,
  agreement_ref   text NOT NULL CHECK (btrim(agreement_ref) <> ''),
  zero_cost       boolean NOT NULL CHECK (zero_cost IS TRUE),
  author_id       uuid NOT NULL,
  approved_by     uuid NOT NULL,
  approved_at     timestamptz NOT NULL,
  valid_from      timestamptz NOT NULL,
  valid_to        timestamptz NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT controlled_release_window_ck CHECK (valid_to > valid_from),
  CONSTRAINT controlled_release_approver_ck CHECK (approved_by <> author_id),
  CONSTRAINT controlled_release_agreements_id_tenant_key UNIQUE (id, tenant_id)
);

CREATE TABLE IF NOT EXISTS public.tenant_subscription_terms (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  plan_id         uuid NOT NULL REFERENCES public.plan_catalog(id) ON DELETE RESTRICT,
  basis           text NOT NULL CHECK (basis IN ('zero_cost_agreement', 'offer_collection')),
  agreement_id    uuid,
  offer_id        uuid REFERENCES public.commercial_offers(id) ON DELETE RESTRICT,
  evidence_ref    text CHECK (evidence_ref IS NULL OR btrim(evidence_ref) <> ''),
  state           text NOT NULL CHECK (state = 'active'),
  period_end      timestamptz NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tenant_subscription_terms_basis_ck CHECK (
    (basis = 'zero_cost_agreement'
      AND agreement_id IS NOT NULL AND offer_id IS NULL AND evidence_ref IS NULL)
    OR (basis = 'offer_collection'
      AND offer_id IS NOT NULL AND evidence_ref IS NOT NULL AND agreement_id IS NULL)
  ),
  CONSTRAINT tenant_subscription_terms_agreement_fk FOREIGN KEY (agreement_id, tenant_id)
    REFERENCES public.controlled_release_agreements(id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT tenant_subscription_terms_tenant_agreement_key UNIQUE (tenant_id, agreement_id)
);

ALTER TABLE public.commercial_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.controlled_release_agreements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_subscription_terms ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.commercial_offers FROM anon, authenticated;
REVOKE ALL ON public.controlled_release_agreements FROM anon, authenticated;
REVOKE ALL ON public.tenant_subscription_terms FROM anon, authenticated;

DROP POLICY IF EXISTS commercial_offers_deny_direct ON public.commercial_offers;
CREATE POLICY commercial_offers_deny_direct ON public.commercial_offers
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS controlled_release_agreements_deny_direct ON public.controlled_release_agreements;
CREATE POLICY controlled_release_agreements_deny_direct ON public.controlled_release_agreements
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS tenant_subscription_terms_deny_direct ON public.tenant_subscription_terms;
CREATE POLICY tenant_subscription_terms_deny_direct ON public.tenant_subscription_terms
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
