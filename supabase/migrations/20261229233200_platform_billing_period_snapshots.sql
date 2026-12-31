-- Practice-runtime billing periods; no release/runtime admission is granted here.
-- billing_term_calendars is platform control-plane versioned configuration, not
-- tenant data. Closed catalogue class: provisioning/control-plane. Published
-- boundaries are owner-supplied; the table is intentionally seeded EMPTY.
-- Publication is by reviewed migration only: the backend role may only read.
-- Each version carries the country's whole calendar; published_at is the column
-- default and a publishing migration does not supply it.
-- All tenant data is school (leaf organization) scoped. Browser roles get no
-- direct access, including calendars; backend authorization remains independent.
-- Existing feature-93 subscription_terms/collection_intents remain canonical.
-- Scope classes (tables without tenant_id):
--   billing_term_calendars   CONTROL_PLANE   owner: platform billing; published country term boundaries
--
-- Forward recovery: these tables hold billing and money evidence once written;
-- keep them. A later migration may drop a policy, trigger or index by name.
BEGIN;
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE TABLE public.billing_term_calendars (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country char(2) NOT NULL CHECK (country ~ '^[A-Z]{2}$'),
  version text NOT NULL CHECK (length(version) BETWEEN 1 AND 128),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL CHECK (ends_at > starts_at),
  published_at timestamptz NOT NULL DEFAULT now(),
  provenance text NOT NULL CHECK (length(provenance) > 0),
  UNIQUE (country, version, starts_at),
  EXCLUDE USING gist (country WITH =, version WITH =, tstzrange(starts_at, ends_at) WITH &&)
);
COMMENT ON TABLE public.billing_term_calendars IS
  'platform control-plane immutable published country billing boundaries; seeded empty; publication authority not admitted';
CREATE TABLE public.platform_billing_accounts (
  subscription_id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  school_id uuid NOT NULL,
  UNIQUE (tenant_id, school_id),
  UNIQUE (tenant_id, school_id, subscription_id),
  FOREIGN KEY (tenant_id, subscription_id) REFERENCES public.tenant_subscription(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY (school_id, tenant_id) REFERENCES public.organizations(id,tenant_id) ON DELETE RESTRICT
);
CREATE TABLE public.platform_billing_periods (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  school_id uuid NOT NULL,
  subscription_id uuid NOT NULL,
  starts_at timestamptz NOT NULL,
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
  invoice_number text NOT NULL CHECK (invoice_number LIKE 'PRACTICE-ONLY-%'),
  practice_only boolean NOT NULL CHECK (practice_only),
  term_no integer NOT NULL CHECK (term_no > 0),
  CHECK (learner_cutoff = starts_at),
  CONSTRAINT platform_billing_periods_whole_amount CHECK (
    amount_minor = GREATEST(rate_minor::numeric * learner_count, minimum_minor)),
  UNIQUE (subscription_id, starts_at),
  UNIQUE (tenant_id, school_id, id),
  FOREIGN KEY (tenant_id, school_id, subscription_id)
    REFERENCES public.platform_billing_accounts(tenant_id,school_id,subscription_id) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX platform_billing_periods_invoice_number ON public.platform_billing_periods(invoice_number);
CREATE INDEX platform_billing_periods_scope_start ON public.platform_billing_periods(tenant_id,school_id,starts_at);
CREATE TABLE public.platform_billing_period_events (
  revision integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id uuid NOT NULL,
  school_id uuid NOT NULL,
  period_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('opened','renewal_linked','paid','reminder_due','read_only')),
  -- What each kind records; no JSON is read to decide.
  invoice_number text,
  term_id text,
  intent_id text,
  effect_id text,
  provider text,
  merchant_account_id text,
  provider_ref text,
  evidence_ref text,
  canonical_ref text CHECK (canonical_ref = 'unrecorded'),
  ends_trial_lapse text CHECK (ends_trial_lapse = 'yes'),
  channel text CHECK (channel = 'in_app'),
  email text CHECK (email = 'disabled'),
  due_at timestamptz,
  effective_at timestamptz,
  export_allowed boolean CHECK (export_allowed),
  CHECK (kind <> 'opened' OR invoice_number IS NOT NULL),
  CHECK (kind <> 'renewal_linked' OR num_nulls(term_id, intent_id, effect_id) = 0),
  CHECK (kind <> 'paid' OR (num_nulls(provider, merchant_account_id, provider_ref, evidence_ref) = 0
    AND length(provider) > 0 AND length(merchant_account_id) > 0 AND length(provider_ref) > 0)),
  CHECK (kind <> 'reminder_due' OR due_at IS NOT NULL),
  CHECK (kind <> 'read_only' OR effective_at IS NOT NULL),
  actor_kind text NOT NULL DEFAULT 'job' CHECK (actor_kind='job'),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (period_id,kind),
  FOREIGN KEY (tenant_id,school_id,period_id)
    REFERENCES public.platform_billing_periods(tenant_id,school_id,id) ON DELETE RESTRICT
);
CREATE INDEX platform_billing_period_events_scope_revision ON public.platform_billing_period_events(tenant_id,school_id,revision);
CREATE TABLE public.platform_billing_standing_revisions (
  tenant_id uuid NOT NULL,
  school_id uuid NOT NULL,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  PRIMARY KEY (tenant_id,school_id),
  FOREIGN KEY (tenant_id,school_id) REFERENCES public.platform_billing_accounts(tenant_id,school_id) ON DELETE RESTRICT
);
CREATE FUNCTION public.bp_billing_period_append_only() RETURNS trigger
LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
  RAISE EXCEPTION 'BILLING_IMMUTABLE: % on %', TG_OP, TG_TABLE_NAME USING ERRCODE='42501';
END; $$;
CREATE TRIGGER billing_period_no_mutation BEFORE UPDATE OR DELETE ON public.billing_term_calendars
  FOR EACH ROW EXECUTE FUNCTION public.bp_billing_period_append_only();
CREATE TRIGGER billing_period_no_truncate BEFORE TRUNCATE ON public.billing_term_calendars
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_billing_period_append_only();
CREATE TRIGGER billing_period_no_mutation BEFORE UPDATE OR DELETE ON public.platform_billing_accounts
  FOR EACH ROW EXECUTE FUNCTION public.bp_billing_period_append_only();
CREATE TRIGGER billing_period_no_truncate BEFORE TRUNCATE ON public.platform_billing_accounts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_billing_period_append_only();
CREATE TRIGGER billing_period_no_mutation BEFORE UPDATE OR DELETE ON public.platform_billing_periods
  FOR EACH ROW EXECUTE FUNCTION public.bp_billing_period_append_only();
CREATE TRIGGER billing_period_no_truncate BEFORE TRUNCATE ON public.platform_billing_periods
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_billing_period_append_only();
CREATE TRIGGER billing_period_no_mutation BEFORE UPDATE OR DELETE ON public.platform_billing_period_events
  FOR EACH ROW EXECUTE FUNCTION public.bp_billing_period_append_only();
CREATE TRIGGER billing_period_no_truncate BEFORE TRUNCATE ON public.platform_billing_period_events
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_billing_period_append_only();
ALTER TABLE public.billing_term_calendars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_billing_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_billing_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_billing_period_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_billing_standing_revisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY billing_term_calendars_no_browser ON public.billing_term_calendars
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY platform_billing_accounts_no_browser ON public.platform_billing_accounts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY platform_billing_periods_no_browser ON public.platform_billing_periods
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY platform_billing_period_events_no_browser ON public.platform_billing_period_events
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY platform_billing_standing_revisions_no_browser ON public.platform_billing_standing_revisions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.billing_term_calendars FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON public.billing_term_calendars TO service_role;
REVOKE ALL ON public.platform_billing_accounts FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,INSERT ON public.platform_billing_accounts TO service_role;
REVOKE ALL ON public.platform_billing_periods FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,INSERT ON public.platform_billing_periods TO service_role;
REVOKE ALL ON public.platform_billing_period_events FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,INSERT ON public.platform_billing_period_events TO service_role;
REVOKE ALL ON public.platform_billing_standing_revisions FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,INSERT ON public.platform_billing_standing_revisions TO service_role;
GRANT UPDATE(revision) ON public.platform_billing_standing_revisions TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.platform_billing_period_events_revision_seq TO service_role;
REVOKE ALL ON SEQUENCE public.platform_billing_period_events_revision_seq FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.bp_billing_period_append_only() FROM PUBLIC,anon,authenticated;
COMMIT;
