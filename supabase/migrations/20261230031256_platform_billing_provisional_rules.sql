-- Provisional billing money rules (feature 93 PBR-1, PBR-2; supervisor ruling
-- 2026-12-23, awaiting the owner). No existing row is changed and no runtime is
-- admitted. All tenant data here is school (leaf organization) scoped.
-- Forward recovery: keep both new tables, which hold money evidence. The amount
-- constraint can be put back in its narrower form only while no period carries
-- a 'proration'.
BEGIN;

-- PBR-1: a trial that ends inside a term is billed pro rata, so the amount is
-- no longer always the whole-term amount. The whole-term check of 20261229233200
-- is replaced by one that is as strict for every other period and derives a
-- pro-rata amount from its own day counts.
ALTER TABLE public.platform_billing_periods
  DROP CONSTRAINT platform_billing_periods_whole_amount;
ALTER TABLE public.platform_billing_periods
  ADD CONSTRAINT platform_billing_periods_amount CHECK (COALESCE(
    CASE WHEN proration_term_starts_at IS NULL THEN
      amount_minor = GREATEST(rate_minor::numeric * learner_count, minimum_minor)
    ELSE
      cadence = 'term'
      AND trial_ends_at = starts_at
      AND proration_term_starts_at < starts_at
      AND proration_term_amount_minor = GREATEST(rate_minor::numeric * learner_count, minimum_minor)
      AND proration_billed_days = ceil(extract(epoch FROM ends_at - starts_at) / 86400)
      AND proration_term_days = ceil(extract(epoch FROM ends_at - proration_term_starts_at) / 86400)
      -- nearest minor unit, a half going up, in exact integer arithmetic
      AND amount_minor = div(
        2 * proration_term_amount_minor::numeric * proration_billed_days
          + proration_term_days,
        2 * proration_term_days::numeric)
    END, false));

-- PBR-2: what an early payer was offered. It is not a period: it confers no
-- access and fixes no figure until a verified charge is received against it.
CREATE TABLE public.platform_billing_quotes (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  school_id uuid NOT NULL,
  subscription_id uuid NOT NULL,
  starts_at timestamptz NOT NULL,
  effect_id uuid NOT NULL UNIQUE,
  ends_at timestamptz NOT NULL CHECK (ends_at > starts_at),
  -- The frozen figures, one typed column each: no JSON is read to decide.
  country char(2) NOT NULL CHECK (country ~ '^[A-Z]{2}$'),
  first_starts_at timestamptz NOT NULL,
  plan_version text NOT NULL CHECK (length(plan_version) > 0),
  trial_ends_at timestamptz,
  price_version text NOT NULL CHECK (length(price_version) > 0),
  region_version text NOT NULL CHECK (length(region_version) > 0),
  region text NOT NULL CHECK (length(region) > 0),
  price_country char(2) NOT NULL,
  cadence text NOT NULL CHECK (cadence IN ('term','month')),
  currency text NOT NULL CHECK (currency IN ('KES','USD')),
  rate_minor bigint NOT NULL CHECK (rate_minor BETWEEN 0 AND 999999999999999),
  minimum_minor bigint NOT NULL CHECK (minimum_minor BETWEEN 0 AND 999999999999999),
  price_effective_at timestamptz NOT NULL,
  tax_status text NOT NULL CHECK (tax_status = 'undetermined'),
  learner_count integer NOT NULL CHECK (learner_count >= 0),
  learner_cutoff timestamptz NOT NULL,
  learner_source_version text NOT NULL CHECK (length(learner_source_version) > 0),
  learner_evidence_ref text NOT NULL CHECK (length(learner_evidence_ref) > 0),
  learner_counted_at timestamptz,
  calendar_version text,
  amount_minor bigint NOT NULL CHECK (amount_minor BETWEEN 1 AND 999999999999999),
  proration_term_starts_at timestamptz,
  proration_billed_days integer,
  proration_term_days integer,
  proration_term_amount_minor bigint,
  CHECK (num_nulls(proration_term_starts_at, proration_billed_days,
    proration_term_days, proration_term_amount_minor) IN (0, 4)),
  quoted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, school_id, id),
  FOREIGN KEY (tenant_id, school_id, subscription_id)
    REFERENCES public.platform_billing_accounts(tenant_id,school_id,subscription_id) ON DELETE RESTRICT
);
CREATE INDEX platform_billing_quotes_scope
  ON public.platform_billing_quotes(tenant_id, school_id, subscription_id, quoted_at);

-- A verified provider charge received against a quote, written before anything
-- else is done with it, so a later failure cannot drop it.
CREATE TABLE public.platform_billing_quote_charges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  school_id uuid NOT NULL,
  quote_id uuid NOT NULL,
  provider text NOT NULL CHECK (length(provider) > 0),
  merchant_account_id text NOT NULL CHECK (length(merchant_account_id) > 0),
  provider_ref text NOT NULL CHECK (length(provider_ref) > 0),
  evidence_ref text NOT NULL CHECK (length(evidence_ref) > 0),
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  currency text NOT NULL CHECK (currency IN ('KES','USD')),
  actor_kind text NOT NULL DEFAULT 'job' CHECK (actor_kind = 'job'),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, school_id, quote_id)
    REFERENCES public.platform_billing_quotes(tenant_id,school_id,id) ON DELETE RESTRICT
);
-- One charge, one quote. The key is tenant-scoped (FR-006); that one charge pays
-- for one tenant only is enforced by bp_billing_charge_one_school below.
CREATE UNIQUE INDEX platform_billing_quote_charges_provider_ref
  ON public.platform_billing_quote_charges(tenant_id, provider, merchant_account_id, provider_ref);
CREATE INDEX platform_billing_quote_charges_scope
  ON public.platform_billing_quote_charges(tenant_id, school_id, quote_id);

CREATE TRIGGER billing_period_no_mutation BEFORE UPDATE OR DELETE ON public.platform_billing_quotes
  FOR EACH ROW EXECUTE FUNCTION public.bp_billing_period_append_only();
CREATE TRIGGER billing_period_no_truncate BEFORE TRUNCATE ON public.platform_billing_quotes
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_billing_period_append_only();
CREATE TRIGGER billing_period_no_mutation BEFORE UPDATE OR DELETE ON public.platform_billing_quote_charges
  FOR EACH ROW EXECUTE FUNCTION public.bp_billing_period_append_only();
CREATE TRIGGER billing_period_no_truncate BEFORE TRUNCATE ON public.platform_billing_quote_charges
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_billing_period_append_only();
ALTER TABLE public.platform_billing_quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_billing_quote_charges ENABLE ROW LEVEL SECURITY;
CREATE POLICY platform_billing_quotes_no_browser ON public.platform_billing_quotes
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY platform_billing_quote_charges_no_browser ON public.platform_billing_quote_charges
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.platform_billing_quotes FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON public.platform_billing_quote_charges FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,INSERT ON public.platform_billing_quotes TO service_role;
GRANT SELECT,INSERT ON public.platform_billing_quote_charges TO service_role;
-- One provider payment is never credited to two schools, whichever of the three
-- money tables recorded it first. The lock serialises writers of one charge;
-- the refusal names no tenant or school.
CREATE FUNCTION public.bp_billing_charge_one_school() RETURNS trigger
LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
  IF NEW.provider_ref IS NULL THEN RETURN NEW; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(
    jsonb_build_array(NEW.provider, NEW.merchant_account_id, NEW.provider_ref)::text, 93));
  IF EXISTS (
    SELECT 1 FROM public.platform_billing_period_events o
    WHERE o.provider=NEW.provider AND o.merchant_account_id=NEW.merchant_account_id
      AND o.provider_ref=NEW.provider_ref AND o.kind='paid'
      AND (o.tenant_id, o.school_id) IS DISTINCT FROM (NEW.tenant_id, NEW.school_id)
    UNION ALL SELECT 1 FROM public.platform_billing_excess_charges o
    WHERE o.provider=NEW.provider AND o.merchant_account_id=NEW.merchant_account_id
      AND o.provider_ref=NEW.provider_ref
      AND (o.tenant_id, o.school_id) IS DISTINCT FROM (NEW.tenant_id, NEW.school_id)
    UNION ALL SELECT 1 FROM public.platform_billing_quote_charges o
    WHERE o.provider=NEW.provider AND o.merchant_account_id=NEW.merchant_account_id
      AND o.provider_ref=NEW.provider_ref
      AND (o.tenant_id, o.school_id) IS DISTINCT FROM (NEW.tenant_id, NEW.school_id)
  ) THEN
    RAISE EXCEPTION 'BILLING_PROVIDER_REF_REUSED' USING ERRCODE='23505';
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER billing_charge_one_school BEFORE INSERT ON public.platform_billing_period_events
  FOR EACH ROW EXECUTE FUNCTION public.bp_billing_charge_one_school();
CREATE TRIGGER billing_charge_one_school BEFORE INSERT ON public.platform_billing_excess_charges
  FOR EACH ROW EXECUTE FUNCTION public.bp_billing_charge_one_school();
CREATE TRIGGER billing_charge_one_school BEFORE INSERT ON public.platform_billing_quote_charges
  FOR EACH ROW EXECUTE FUNCTION public.bp_billing_charge_one_school();
REVOKE ALL ON FUNCTION public.bp_billing_charge_one_school() FROM PUBLIC,anon,authenticated;
COMMIT;
