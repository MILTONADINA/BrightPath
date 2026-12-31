-- Repairs to the practice-runtime billing periods after independent verification
-- of 20261229210200. Additive only: no existing row is changed and no runtime is
-- admitted. All tenant data here is school (leaf organization) scoped.
-- Forward recovery: keep platform_billing_excess_charges, which holds money
-- evidence. A later migration drops a constraint, index or trigger added here by
-- name; nothing here rewrites a row.
BEGIN;
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- A verified provider charge that could not settle its period. Kept for refund
-- or manual reconciliation; it never marks anything paid.
CREATE TABLE public.platform_billing_excess_charges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_ref text NOT NULL CHECK (length(provider_ref) > 0),
  tenant_id uuid NOT NULL,
  school_id uuid NOT NULL,
  period_id uuid NOT NULL,
  evidence_ref text NOT NULL CHECK (length(evidence_ref) > 0),
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  currency text NOT NULL CHECK (currency IN ('KES','USD')),
  actor_kind text NOT NULL DEFAULT 'job' CHECK (actor_kind='job'),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id,school_id,period_id)
    REFERENCES public.platform_billing_periods(tenant_id,school_id,id) ON DELETE RESTRICT
);
-- One record per charge and period, so redelivery adds nothing; also the scoped
-- access path. The practice runtime has no merchant account to key by: admitting
-- a real provider adds merchant_account_id here and to the paid-reference index.
CREATE UNIQUE INDEX platform_billing_excess_charges_once
  ON public.platform_billing_excess_charges(tenant_id,school_id,period_id,provider_ref);
CREATE TRIGGER billing_period_no_mutation BEFORE UPDATE OR DELETE ON public.platform_billing_excess_charges
  FOR EACH ROW EXECUTE FUNCTION public.bp_billing_period_append_only();
CREATE TRIGGER billing_period_no_truncate BEFORE TRUNCATE ON public.platform_billing_excess_charges
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_billing_period_append_only();
ALTER TABLE public.platform_billing_excess_charges ENABLE ROW LEVEL SECURITY;
CREATE POLICY platform_billing_excess_charges_no_browser ON public.platform_billing_excess_charges
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.platform_billing_excess_charges FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,INSERT ON public.platform_billing_excess_charges TO service_role;

CREATE UNIQUE INDEX platform_billing_paid_provider_ref
  ON public.platform_billing_period_events((payload->>'providerRef')) WHERE kind='paid';

ALTER TABLE public.platform_billing_periods
  ADD CONSTRAINT platform_billing_periods_no_overlap
    EXCLUDE USING gist (subscription_id WITH =, tstzrange(starts_at, ends_at) WITH &&),
  ADD CONSTRAINT platform_billing_periods_measured CHECK (
    jsonb_typeof(snapshot->'learners'->'count') = 'number'
    AND jsonb_typeof(snapshot->'learners'->'cutoff') = 'string'
    AND jsonb_typeof(snapshot->'learners'->'sourceVersion') = 'string'
    AND jsonb_typeof(snapshot->'learners'->'evidenceRef') = 'string'
    AND jsonb_typeof(snapshot->'price'->'version') = 'string'
    AND jsonb_typeof(snapshot->'price'->'regionVersion') = 'string'
    AND jsonb_typeof(snapshot->'price'->'region') = 'string'
    AND jsonb_typeof(snapshot->'price'->'rateMinor') = 'string'
    AND jsonb_typeof(snapshot->'price'->'minimumMinor') = 'string');

CREATE FUNCTION public.bp_billing_standing_advances() RETURNS trigger
LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
  IF NEW.revision <= OLD.revision THEN
    RAISE EXCEPTION 'BILLING_REVISION_NOT_ADVANCING' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER billing_standing_advances BEFORE UPDATE ON public.platform_billing_standing_revisions
  FOR EACH ROW EXECUTE FUNCTION public.bp_billing_standing_advances();

-- A declined or cancelled attempt is not the outcome of a term's collection: the
-- one intent of a billed term stays reconcilable (feature 93 FR-007, FR-012).
CREATE FUNCTION public.bp_billing_intent_not_failable() RETURNS trigger
LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.subscription_terms t
    JOIN public.platform_billing_periods p
      ON p.tenant_id=t.tenant_id AND p.subscription_id=t.subscription_id AND p.id=t.intent_id
    WHERE t.tenant_id=NEW.tenant_id AND t.id=NEW.term_id
  ) THEN
    RAISE EXCEPTION 'BILLING_INTENT_NOT_FAILABLE' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER billing_intent_not_failable BEFORE UPDATE OF status ON public.collection_intents
  FOR EACH ROW WHEN (NEW.status = 'failed') EXECUTE FUNCTION public.bp_billing_intent_not_failable();

REVOKE ALL ON FUNCTION public.bp_billing_standing_advances() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.bp_billing_intent_not_failable() FROM PUBLIC,anon,authenticated;
COMMIT;
