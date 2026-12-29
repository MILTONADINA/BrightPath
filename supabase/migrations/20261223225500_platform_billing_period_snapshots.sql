-- Practice-runtime billing periods; no release/runtime admission is granted here.
-- billing_term_calendars is platform control-plane versioned configuration, not
-- tenant data. Closed catalogue class: provisioning/control-plane. Published
-- boundaries are owner-supplied; the table is intentionally seeded EMPTY.
-- All tenant data is school (leaf organization) scoped. Browser roles get no
-- direct access, including calendars; backend authorization remains independent.
-- Existing feature-93 subscription_terms/collection_intents remain canonical.
-- Scope classes (tables without tenant_id):
--   billing_term_calendars   CONTROL_PLANE   owner: platform billing; published country term boundaries
--
-- Forward recovery: these tables hold billing and money evidence once written;
-- keep them. A later migration may drop a policy, trigger or index by name.
BEGIN;
CREATE TABLE public.billing_term_calendars (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country char(2) NOT NULL CHECK (country ~ '^[A-Z]{2}$'),
  version text NOT NULL CHECK (length(version) BETWEEN 1 AND 128),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL CHECK (ends_at > starts_at),
  published_at timestamptz NOT NULL DEFAULT now(),
  provenance text NOT NULL CHECK (length(provenance) > 0),
  UNIQUE (country, version, starts_at)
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
  snapshot jsonb NOT NULL CHECK (jsonb_typeof(snapshot) = 'object'),
  CHECK (snapshot ?& ARRAY['scope','price','learners','startsAt','endsAt','calendarVersion','amountMinor','invoiceNumber','practiceOnly','termNo']),
  CHECK ((snapshot->'price') ?& ARRAY['version','regionVersion','region','country','cadence','currency','rateMinor','minimumMinor','effectiveAt','tax']),
  CHECK ((snapshot->'learners') ?& ARRAY['count','cutoff','sourceVersion','evidenceRef']),
  CHECK ((snapshot->'learners'->>'count') ~ '^[0-9]+$'),
  CHECK ((snapshot->'learners'->>'cutoff')::timestamptz = starts_at),
  CHECK ((snapshot->'price'->>'rateMinor') ~ '^[0-9]{1,15}$'),
  CHECK ((snapshot->'price'->>'minimumMinor') ~ '^[0-9]{1,15}$'),
  CHECK ((snapshot->>'amountMinor')::numeric = GREATEST(
    (snapshot->'price'->>'rateMinor')::numeric * (snapshot->'learners'->>'count')::numeric,
    (snapshot->'price'->>'minimumMinor')::numeric)),
  UNIQUE (subscription_id, starts_at),
  UNIQUE (tenant_id, school_id, id),
  FOREIGN KEY (tenant_id, school_id, subscription_id)
    REFERENCES public.platform_billing_accounts(tenant_id,school_id,subscription_id) ON DELETE RESTRICT,
  CHECK (snapshot->'scope'->>'tenantId' IS NOT NULL AND snapshot->'scope'->>'tenantId'=tenant_id::text),
  CHECK (snapshot->'scope'->>'schoolId' IS NOT NULL AND snapshot->'scope'->>'schoolId'=school_id::text),
  CHECK (snapshot->'scope'->>'subscriptionId' IS NOT NULL AND snapshot->'scope'->>'subscriptionId'=subscription_id::text),
  CHECK ((snapshot->>'startsAt')::timestamptz IS NOT NULL AND (snapshot->>'startsAt')::timestamptz=starts_at),
  CHECK ((snapshot->>'endsAt')::timestamptz IS NOT NULL AND (snapshot->>'endsAt')::timestamptz=ends_at),
  CHECK (snapshot->>'amountMinor' IS NOT NULL AND snapshot->>'amountMinor' ~ '^[0-9]{1,15}$'),
  CHECK ((snapshot->>'amountMinor')::numeric > 0),
  CHECK (snapshot->'price'->>'currency' IS NOT NULL AND snapshot->'price'->>'currency' IN ('KES','USD')),
  CHECK (snapshot->'price'->'tax' = '{"status":"undetermined","rate":null}'::jsonb),
  CHECK (snapshot->>'invoiceNumber' IS NOT NULL AND snapshot->>'invoiceNumber' LIKE 'PRACTICE-ONLY-%'),
  CHECK (snapshot->'practiceOnly' = 'true'::jsonb)
);
CREATE UNIQUE INDEX platform_billing_periods_invoice_number ON public.platform_billing_periods((snapshot->>'invoiceNumber'));
CREATE INDEX platform_billing_periods_scope_start ON public.platform_billing_periods(tenant_id,school_id,starts_at);
CREATE TABLE public.platform_billing_period_events (
  revision integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id uuid NOT NULL,
  school_id uuid NOT NULL,
  period_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('opened','renewal_linked','paid','reminder_due','read_only')),
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload)='object'),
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
GRANT SELECT,INSERT ON public.billing_term_calendars TO service_role;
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
