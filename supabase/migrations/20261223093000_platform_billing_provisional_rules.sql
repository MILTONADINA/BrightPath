-- Provisional billing money rules (feature 93 PBR-1, PBR-2; supervisor ruling
-- 2026-12-23, awaiting the owner). No existing row is changed and no runtime is
-- admitted. All tenant data here is school (leaf organization) scoped.
-- Forward recovery: keep both new tables, which hold money evidence. The amount
-- constraint can be put back in its narrower form only while no period carries
-- a 'proration'.
BEGIN;

-- PBR-1: a trial that ends inside a term is billed pro rata, so the amount is
-- no longer always the whole-term amount. The unnamed check of
-- 20261222194000 is replaced by a named one that is as strict for every other
-- period and derives a pro-rata amount from its own day counts.
DO $$
DECLARE found text[];
BEGIN
  SELECT array_agg(conname::text) INTO found FROM pg_constraint
  WHERE conrelid = 'public.platform_billing_periods'::regclass AND contype = 'c'
    AND pg_get_constraintdef(oid) LIKE '%GREATEST%';
  IF array_length(found, 1) IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION 'expected one billing amount constraint, found %', found;
  END IF;
  EXECUTE format('ALTER TABLE public.platform_billing_periods DROP CONSTRAINT %I', found[1]);
END $$;
ALTER TABLE public.platform_billing_periods
  ADD CONSTRAINT platform_billing_periods_amount CHECK (COALESCE(
    CASE WHEN NOT snapshot ? 'proration' THEN
      (snapshot->>'amountMinor')::numeric = GREATEST(
        (snapshot->'price'->>'rateMinor')::numeric * (snapshot->'learners'->>'count')::numeric,
        (snapshot->'price'->>'minimumMinor')::numeric)
    ELSE
      snapshot->'price'->>'cadence' = 'term'
      AND (snapshot->'scope'->>'trialEndsAt')::timestamptz = starts_at
      AND (snapshot->'proration'->>'termStartsAt')::timestamptz < starts_at
      AND (snapshot->'proration'->>'termAmountMinor')::numeric = GREATEST(
        (snapshot->'price'->>'rateMinor')::numeric * (snapshot->'learners'->>'count')::numeric,
        (snapshot->'price'->>'minimumMinor')::numeric)
      AND (snapshot->'proration'->>'billedDays')::numeric
        = ceil(extract(epoch FROM ends_at - starts_at) / 86400)
      AND (snapshot->'proration'->>'termDays')::numeric
        = ceil(extract(epoch FROM ends_at - (snapshot->'proration'->>'termStartsAt')::timestamptz) / 86400)
      -- nearest minor unit, a half going up, in exact integer arithmetic
      AND (snapshot->>'amountMinor')::numeric = div(
        2 * (snapshot->'proration'->>'termAmountMinor')::numeric
          * (snapshot->'proration'->>'billedDays')::numeric
          + (snapshot->'proration'->>'termDays')::numeric,
        2 * (snapshot->'proration'->>'termDays')::numeric)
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
  snapshot jsonb NOT NULL CHECK (jsonb_typeof(snapshot) = 'object'),
  quoted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, school_id, id),
  FOREIGN KEY (tenant_id, school_id, subscription_id)
    REFERENCES public.platform_billing_accounts(tenant_id,school_id,subscription_id) ON DELETE RESTRICT,
  CHECK (COALESCE(
    snapshot->'scope'->>'tenantId' = tenant_id::text
    AND snapshot->'scope'->>'schoolId' = school_id::text
    AND snapshot->'scope'->>'subscriptionId' = subscription_id::text
    AND (snapshot->>'startsAt')::timestamptz = starts_at
    AND snapshot->>'amountMinor' ~ '^[0-9]{1,15}$'
    AND snapshot->'price'->>'currency' IN ('KES','USD'), false))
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
  provider_ref text NOT NULL CHECK (length(provider_ref) > 0),
  evidence_ref text NOT NULL CHECK (length(evidence_ref) > 0),
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  currency text NOT NULL CHECK (currency IN ('KES','USD')),
  actor_kind text NOT NULL DEFAULT 'job' CHECK (actor_kind = 'job'),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, school_id, quote_id)
    REFERENCES public.platform_billing_quotes(tenant_id,school_id,id) ON DELETE RESTRICT
);
-- One charge, one quote. Like the paid-reference index, this gains
-- merchant_account_id when a real provider is admitted.
CREATE UNIQUE INDEX platform_billing_quote_charges_provider_ref
  ON public.platform_billing_quote_charges(provider_ref);
CREATE INDEX platform_billing_quote_charges_scope
  ON public.platform_billing_quote_charges(tenant_id, school_id, quote_id);

DO $$ DECLARE table_name text; BEGIN
  FOREACH table_name IN ARRAY ARRAY['platform_billing_quotes','platform_billing_quote_charges'] LOOP
    EXECUTE format('CREATE TRIGGER billing_period_no_mutation BEFORE UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.bp_billing_period_append_only()', table_name);
    EXECUTE format('CREATE TRIGGER billing_period_no_truncate BEFORE TRUNCATE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.bp_billing_period_append_only()', table_name);
  END LOOP;
END $$;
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
COMMIT;
