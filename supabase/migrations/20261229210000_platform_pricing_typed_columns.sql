-- Feature 36 FR-025..FR-034; feature 14 FR-008 (ledger BM-228): the pricing
-- tables keep their facts in typed columns instead of unregistered JSON. Every
-- stored value is moved column for column and checked against the old document
-- before the JSON column is dropped; no trigger is disabled and no row is
-- updated. Every function returns the same documents as before.
-- tax was CHECKed to be NULL on every row, so it is dropped; reads still say null.
--
-- Scope classes (feature 14 FR-014; global server-selected scope, browser roles have no access):
--   platform_price_list_versions    PLATFORM_CATALOGUE  owner: platform operators; published by two-person approval only
--   platform_region_map_versions    PLATFORM_CATALOGUE  owner: platform operators; published by two-person approval only
--   platform_trial_term_versions    PLATFORM_CATALOGUE  owner: platform operators; published by two-person approval only
--   platform_pricing_publications   PLATFORM_CATALOGUE  owner: platform operators; append-only publication facts
--   platform_price_drafts           PLATFORM_CATALOGUE  owner: platform operators; append-only drafts
--   platform_price_approvals        PLATFORM_CATALOGUE  owner: platform operators; append-only approval facts
--
-- Forward recovery: add a new migration that restores a document column from
-- these typed columns through platform_pricing_payload; never rewrite history.
BEGIN;

-- Conversion helpers. The casts are fixed to UTC, so each is deterministic.
CREATE FUNCTION public.platform_pricing_countries(payload jsonb, region text)
RETURNS text[] LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$
  SELECT ARRAY(SELECT e.key FROM jsonb_each_text(payload) e WHERE e.value = region ORDER BY e.key)
$$;
CREATE FUNCTION public.platform_pricing_digest(document jsonb)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$
  SELECT encode(sha256(convert_to(document::text, 'UTF8')), 'hex')
$$;
CREATE FUNCTION public.platform_pricing_instant(value text)
RETURNS timestamptz LANGUAGE sql IMMUTABLE SET search_path = pg_catalog SET timezone = 'UTC' AS $$
  SELECT value::timestamptz
$$;

-- The documents rebuilt from typed columns.
CREATE FUNCTION public.platform_pricing_price_json(currency text, period text, unit_minor bigint, minimum_minor bigint)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$
  SELECT jsonb_build_object('currency',currency,'period',period,'unit_minor',unit_minor::text,
    'minimum_minor',minimum_minor::text,'prepaid',true,'all_modules',true,
    'setup_fee_minor','0','sms_pricing','at_cost')
$$;
CREATE FUNCTION public.platform_pricing_list_json(
  kc text, kp text, ku bigint, km bigint, ac text, ap text, au bigint, am bigint,
  wc text, wp text, wu bigint, wm bigint)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$
  SELECT jsonb_build_object('KENYA',public.platform_pricing_price_json(kc,kp,ku,km),
    'AFRICA',public.platform_pricing_price_json(ac,ap,au,am),
    'WORLD',public.platform_pricing_price_json(wc,wp,wu,wm))
$$;
CREATE FUNCTION public.platform_pricing_map_json(kenya text[], africa text[], world text[])
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$
  SELECT coalesce(jsonb_object_agg(c.code, c.region), '{}'::jsonb) FROM (
    SELECT unnest(kenya) AS code, 'KENYA' AS region
    UNION ALL SELECT unnest(africa), 'AFRICA'
    UNION ALL SELECT unnest(world), 'WORLD') c
$$;
CREATE FUNCTION public.platform_pricing_trial_json(length_days integer, sms_allowance integer)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$
  SELECT jsonb_build_object('length_days',length_days,'sms_allowance',sms_allowance)
$$;

ALTER TABLE public.platform_price_list_versions
  ADD COLUMN kenya_currency varchar(3) GENERATED ALWAYS AS (payload->'KENYA'->>'currency') STORED,
  ADD COLUMN kenya_period text GENERATED ALWAYS AS (payload->'KENYA'->>'period') STORED,
  ADD COLUMN kenya_unit_minor bigint GENERATED ALWAYS AS ((payload->'KENYA'->>'unit_minor')::bigint) STORED,
  ADD COLUMN kenya_minimum_minor bigint GENERATED ALWAYS AS ((payload->'KENYA'->>'minimum_minor')::bigint) STORED,
  ADD COLUMN africa_currency varchar(3) GENERATED ALWAYS AS (payload->'AFRICA'->>'currency') STORED,
  ADD COLUMN africa_period text GENERATED ALWAYS AS (payload->'AFRICA'->>'period') STORED,
  ADD COLUMN africa_unit_minor bigint GENERATED ALWAYS AS ((payload->'AFRICA'->>'unit_minor')::bigint) STORED,
  ADD COLUMN africa_minimum_minor bigint GENERATED ALWAYS AS ((payload->'AFRICA'->>'minimum_minor')::bigint) STORED,
  ADD COLUMN world_currency varchar(3) GENERATED ALWAYS AS (payload->'WORLD'->>'currency') STORED,
  ADD COLUMN world_period text GENERATED ALWAYS AS (payload->'WORLD'->>'period') STORED,
  ADD COLUMN world_unit_minor bigint GENERATED ALWAYS AS ((payload->'WORLD'->>'unit_minor')::bigint) STORED,
  ADD COLUMN world_minimum_minor bigint GENERATED ALWAYS AS ((payload->'WORLD'->>'minimum_minor')::bigint) STORED;

ALTER TABLE public.platform_region_map_versions
  ADD COLUMN kenya_countries text[] GENERATED ALWAYS AS (public.platform_pricing_countries(payload, 'KENYA')) STORED,
  ADD COLUMN africa_countries text[] GENERATED ALWAYS AS (public.platform_pricing_countries(payload, 'AFRICA')) STORED,
  ADD COLUMN world_countries text[] GENERATED ALWAYS AS (public.platform_pricing_countries(payload, 'WORLD')) STORED;

ALTER TABLE public.platform_trial_term_versions
  ADD COLUMN length_days integer GENERATED ALWAYS AS ((payload->>'length_days')::integer) STORED,
  ADD COLUMN sms_allowance integer GENERATED ALWAYS AS ((payload->>'sms_allowance')::integer) STORED;

ALTER TABLE public.platform_price_drafts
  ADD COLUMN kenya_currency varchar(3) GENERATED ALWAYS AS (CASE WHEN kind = 'price_list' THEN payload->'KENYA'->>'currency' END) STORED,
  ADD COLUMN kenya_period text GENERATED ALWAYS AS (CASE WHEN kind = 'price_list' THEN payload->'KENYA'->>'period' END) STORED,
  ADD COLUMN kenya_unit_minor bigint GENERATED ALWAYS AS (CASE WHEN kind = 'price_list' THEN (payload->'KENYA'->>'unit_minor')::bigint END) STORED,
  ADD COLUMN kenya_minimum_minor bigint GENERATED ALWAYS AS (CASE WHEN kind = 'price_list' THEN (payload->'KENYA'->>'minimum_minor')::bigint END) STORED,
  ADD COLUMN africa_currency varchar(3) GENERATED ALWAYS AS (CASE WHEN kind = 'price_list' THEN payload->'AFRICA'->>'currency' END) STORED,
  ADD COLUMN africa_period text GENERATED ALWAYS AS (CASE WHEN kind = 'price_list' THEN payload->'AFRICA'->>'period' END) STORED,
  ADD COLUMN africa_unit_minor bigint GENERATED ALWAYS AS (CASE WHEN kind = 'price_list' THEN (payload->'AFRICA'->>'unit_minor')::bigint END) STORED,
  ADD COLUMN africa_minimum_minor bigint GENERATED ALWAYS AS (CASE WHEN kind = 'price_list' THEN (payload->'AFRICA'->>'minimum_minor')::bigint END) STORED,
  ADD COLUMN world_currency varchar(3) GENERATED ALWAYS AS (CASE WHEN kind = 'price_list' THEN payload->'WORLD'->>'currency' END) STORED,
  ADD COLUMN world_period text GENERATED ALWAYS AS (CASE WHEN kind = 'price_list' THEN payload->'WORLD'->>'period' END) STORED,
  ADD COLUMN world_unit_minor bigint GENERATED ALWAYS AS (CASE WHEN kind = 'price_list' THEN (payload->'WORLD'->>'unit_minor')::bigint END) STORED,
  ADD COLUMN world_minimum_minor bigint GENERATED ALWAYS AS (CASE WHEN kind = 'price_list' THEN (payload->'WORLD'->>'minimum_minor')::bigint END) STORED,
  ADD COLUMN kenya_countries text[] GENERATED ALWAYS AS (CASE WHEN kind = 'region_map' THEN public.platform_pricing_countries(payload, 'KENYA') END) STORED,
  ADD COLUMN africa_countries text[] GENERATED ALWAYS AS (CASE WHEN kind = 'region_map' THEN public.platform_pricing_countries(payload, 'AFRICA') END) STORED,
  ADD COLUMN world_countries text[] GENERATED ALWAYS AS (CASE WHEN kind = 'region_map' THEN public.platform_pricing_countries(payload, 'WORLD') END) STORED,
  ADD COLUMN length_days integer GENERATED ALWAYS AS (CASE WHEN kind = 'trial_terms' THEN (payload->>'length_days')::integer END) STORED,
  ADD COLUMN sms_allowance integer GENERATED ALWAYS AS (CASE WHEN kind = 'trial_terms' THEN (payload->>'sms_allowance')::integer END) STORED;

CREATE FUNCTION public.platform_pricing_payload(v public.platform_price_list_versions)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$
  SELECT public.platform_pricing_list_json(v.kenya_currency, v.kenya_period, v.kenya_unit_minor, v.kenya_minimum_minor, v.africa_currency, v.africa_period, v.africa_unit_minor, v.africa_minimum_minor, v.world_currency, v.world_period, v.world_unit_minor, v.world_minimum_minor)
$$;

CREATE FUNCTION public.platform_pricing_payload(v public.platform_region_map_versions)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$
  SELECT public.platform_pricing_map_json(v.kenya_countries, v.africa_countries, v.world_countries)
$$;

CREATE FUNCTION public.platform_pricing_payload(v public.platform_trial_term_versions)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$
  SELECT public.platform_pricing_trial_json(v.length_days, v.sms_allowance)
$$;

CREATE FUNCTION public.platform_pricing_payload(v public.platform_price_drafts)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$
  SELECT CASE v.kind WHEN 'price_list' THEN public.platform_pricing_list_json(v.kenya_currency, v.kenya_period, v.kenya_unit_minor, v.kenya_minimum_minor, v.africa_currency, v.africa_period, v.africa_unit_minor, v.africa_minimum_minor, v.world_currency, v.world_period, v.world_unit_minor, v.world_minimum_minor)
    WHEN 'region_map' THEN public.platform_pricing_map_json(v.kenya_countries, v.africa_countries, v.world_countries)
    ELSE public.platform_pricing_trial_json(v.length_days, v.sms_allowance) END
$$;

DO $$ BEGIN
  IF (SELECT count(*) FILTER (WHERE public.platform_pricing_payload(r) IS NOT DISTINCT FROM r.payload) FROM public.platform_price_list_versions r)
      <> (SELECT count(*) FROM public.platform_price_list_versions) THEN
    RAISE EXCEPTION 'typed pricing columns differ from the stored document in platform_price_list_versions: % of % rows',
      (SELECT count(*) FILTER (WHERE NOT (public.platform_pricing_payload(r) IS NOT DISTINCT FROM r.payload)) FROM public.platform_price_list_versions r),
      (SELECT count(*) FROM public.platform_price_list_versions);
  END IF;
END $$;
DO $$ BEGIN
  IF (SELECT count(*) FILTER (WHERE public.platform_pricing_payload(r) IS NOT DISTINCT FROM r.payload) FROM public.platform_region_map_versions r)
      <> (SELECT count(*) FROM public.platform_region_map_versions) THEN
    RAISE EXCEPTION 'typed pricing columns differ from the stored document in platform_region_map_versions: % of % rows',
      (SELECT count(*) FILTER (WHERE NOT (public.platform_pricing_payload(r) IS NOT DISTINCT FROM r.payload)) FROM public.platform_region_map_versions r),
      (SELECT count(*) FROM public.platform_region_map_versions);
  END IF;
END $$;
DO $$ BEGIN
  IF (SELECT count(*) FILTER (WHERE public.platform_pricing_payload(r) IS NOT DISTINCT FROM r.payload) FROM public.platform_trial_term_versions r)
      <> (SELECT count(*) FROM public.platform_trial_term_versions) THEN
    RAISE EXCEPTION 'typed pricing columns differ from the stored document in platform_trial_term_versions: % of % rows',
      (SELECT count(*) FILTER (WHERE NOT (public.platform_pricing_payload(r) IS NOT DISTINCT FROM r.payload)) FROM public.platform_trial_term_versions r),
      (SELECT count(*) FROM public.platform_trial_term_versions);
  END IF;
END $$;
DO $$ BEGIN
  IF (SELECT count(*) FILTER (WHERE public.platform_pricing_payload(r) IS NOT DISTINCT FROM r.payload) FROM public.platform_price_drafts r)
      <> (SELECT count(*) FROM public.platform_price_drafts) THEN
    RAISE EXCEPTION 'typed pricing columns differ from the stored document in platform_price_drafts: % of % rows',
      (SELECT count(*) FILTER (WHERE NOT (public.platform_pricing_payload(r) IS NOT DISTINCT FROM r.payload)) FROM public.platform_price_drafts r),
      (SELECT count(*) FROM public.platform_price_drafts);
  END IF;
END $$;

ALTER TABLE public.platform_price_list_versions
  ALTER COLUMN kenya_currency DROP EXPRESSION,
  ALTER COLUMN kenya_period DROP EXPRESSION,
  ALTER COLUMN kenya_unit_minor DROP EXPRESSION,
  ALTER COLUMN kenya_minimum_minor DROP EXPRESSION,
  ALTER COLUMN africa_currency DROP EXPRESSION,
  ALTER COLUMN africa_period DROP EXPRESSION,
  ALTER COLUMN africa_unit_minor DROP EXPRESSION,
  ALTER COLUMN africa_minimum_minor DROP EXPRESSION,
  ALTER COLUMN world_currency DROP EXPRESSION,
  ALTER COLUMN world_period DROP EXPRESSION,
  ALTER COLUMN world_unit_minor DROP EXPRESSION,
  ALTER COLUMN world_minimum_minor DROP EXPRESSION,
  DROP COLUMN payload,
  DROP COLUMN tax;
ALTER TABLE public.platform_price_list_versions
  ALTER COLUMN kenya_currency SET NOT NULL,
  ALTER COLUMN kenya_period SET NOT NULL,
  ALTER COLUMN kenya_unit_minor SET NOT NULL,
  ALTER COLUMN kenya_minimum_minor SET NOT NULL,
  ALTER COLUMN africa_currency SET NOT NULL,
  ALTER COLUMN africa_period SET NOT NULL,
  ALTER COLUMN africa_unit_minor SET NOT NULL,
  ALTER COLUMN africa_minimum_minor SET NOT NULL,
  ALTER COLUMN world_currency SET NOT NULL,
  ALTER COLUMN world_period SET NOT NULL,
  ALTER COLUMN world_unit_minor SET NOT NULL,
  ALTER COLUMN world_minimum_minor SET NOT NULL,
  ADD CONSTRAINT platform_price_list_versions_typed_facts CHECK (
    public.platform_pricing_valid_payload('price_list', public.platform_pricing_list_json(kenya_currency, kenya_period, kenya_unit_minor, kenya_minimum_minor, africa_currency, africa_period, africa_unit_minor, africa_minimum_minor, world_currency, world_period, world_unit_minor, world_minimum_minor)));

ALTER TABLE public.platform_region_map_versions
  ALTER COLUMN kenya_countries DROP EXPRESSION,
  ALTER COLUMN africa_countries DROP EXPRESSION,
  ALTER COLUMN world_countries DROP EXPRESSION,
  DROP COLUMN payload,
  DROP COLUMN tax;
ALTER TABLE public.platform_region_map_versions
  ALTER COLUMN kenya_countries SET NOT NULL,
  ALTER COLUMN africa_countries SET NOT NULL,
  ALTER COLUMN world_countries SET NOT NULL,
  ADD CONSTRAINT platform_region_map_versions_typed_facts CHECK (
    public.platform_pricing_valid_payload('region_map', public.platform_pricing_map_json(kenya_countries, africa_countries, world_countries)) AND NOT kenya_countries && africa_countries
    AND NOT kenya_countries && world_countries AND NOT africa_countries && world_countries);

ALTER TABLE public.platform_trial_term_versions
  ALTER COLUMN length_days DROP EXPRESSION,
  ALTER COLUMN sms_allowance DROP EXPRESSION,
  DROP COLUMN payload,
  DROP COLUMN tax;
ALTER TABLE public.platform_trial_term_versions
  ALTER COLUMN length_days SET NOT NULL,
  ALTER COLUMN sms_allowance SET NOT NULL,
  ADD CONSTRAINT platform_trial_term_versions_typed_facts CHECK (
    public.platform_pricing_valid_payload('trial_terms', public.platform_pricing_trial_json(length_days, sms_allowance)));

ALTER TABLE public.platform_price_drafts DROP CONSTRAINT platform_price_drafts_payload;
ALTER TABLE public.platform_price_drafts
  ALTER COLUMN kenya_currency DROP EXPRESSION,
  ALTER COLUMN kenya_period DROP EXPRESSION,
  ALTER COLUMN kenya_unit_minor DROP EXPRESSION,
  ALTER COLUMN kenya_minimum_minor DROP EXPRESSION,
  ALTER COLUMN africa_currency DROP EXPRESSION,
  ALTER COLUMN africa_period DROP EXPRESSION,
  ALTER COLUMN africa_unit_minor DROP EXPRESSION,
  ALTER COLUMN africa_minimum_minor DROP EXPRESSION,
  ALTER COLUMN world_currency DROP EXPRESSION,
  ALTER COLUMN world_period DROP EXPRESSION,
  ALTER COLUMN world_unit_minor DROP EXPRESSION,
  ALTER COLUMN world_minimum_minor DROP EXPRESSION,
  ALTER COLUMN kenya_countries DROP EXPRESSION,
  ALTER COLUMN africa_countries DROP EXPRESSION,
  ALTER COLUMN world_countries DROP EXPRESSION,
  ALTER COLUMN length_days DROP EXPRESSION,
  ALTER COLUMN sms_allowance DROP EXPRESSION,
  DROP COLUMN payload;
ALTER TABLE public.platform_price_drafts ADD CONSTRAINT platform_price_drafts_typed_facts CHECK (
    (kind = 'price_list') = (num_nonnulls(kenya_currency, kenya_period, kenya_unit_minor, kenya_minimum_minor, africa_currency, africa_period, africa_unit_minor, africa_minimum_minor, world_currency, world_period, world_unit_minor, world_minimum_minor) = 12)
    AND (kind = 'price_list' OR num_nonnulls(kenya_currency, kenya_period, kenya_unit_minor, kenya_minimum_minor, africa_currency, africa_period, africa_unit_minor, africa_minimum_minor, world_currency, world_period, world_unit_minor, world_minimum_minor) = 0)
    AND (kind = 'region_map') = (num_nonnulls(kenya_countries, africa_countries, world_countries) = 3)
    AND (kind = 'region_map' OR num_nonnulls(kenya_countries, africa_countries, world_countries) = 0)
    AND (kind = 'trial_terms') = (num_nonnulls(length_days, sms_allowance) = 2)
    AND (kind = 'trial_terms' OR num_nonnulls(length_days, sms_allowance) = 0)
    AND public.platform_pricing_valid_payload(kind, CASE kind WHEN 'price_list' THEN public.platform_pricing_list_json(kenya_currency, kenya_period, kenya_unit_minor, kenya_minimum_minor, africa_currency, africa_period, africa_unit_minor, africa_minimum_minor, world_currency, world_period, world_unit_minor, world_minimum_minor)
      WHEN 'region_map' THEN public.platform_pricing_map_json(kenya_countries, africa_countries, world_countries)
      ELSE public.platform_pricing_trial_json(length_days, sms_allowance) END));

-- Accepted quotes. FR-029: the amount a quote was accepted at is stored, never
-- worked out again on read.
ALTER TABLE public.platform_accepted_quotes
  ADD COLUMN country varchar(2) GENERATED ALWAYS AS (quote->>'country') STORED,
  ADD COLUMN active_students bigint GENERATED ALWAYS AS ((quote->>'active_students')::bigint) STORED,
  ADD COLUMN region text GENERATED ALWAYS AS (quote->>'region') STORED,
  ADD COLUMN currency varchar(3) GENERATED ALWAYS AS (quote->>'currency') STORED,
  ADD COLUMN period text GENERATED ALWAYS AS (quote->>'period') STORED,
  ADD COLUMN unit_minor bigint GENERATED ALWAYS AS ((quote->>'unit_minor')::bigint) STORED,
  ADD COLUMN minimum_minor bigint GENERATED ALWAYS AS ((quote->>'minimum_minor')::bigint) STORED,
  ADD COLUMN subtotal_minor bigint GENERATED ALWAYS AS ((quote->>'subtotal_minor')::bigint) STORED,
  ADD COLUMN amount_minor bigint GENERATED ALWAYS AS ((quote->>'amount_minor')::bigint) STORED,
  ADD COLUMN minimum_applied boolean GENERATED ALWAYS AS ((quote->>'minimum_applied')::boolean) STORED,
  ADD COLUMN price_list_version_id uuid GENERATED ALWAYS AS ((quote->>'price_list_version_id')::uuid) STORED,
  ADD COLUMN region_map_version_id uuid GENERATED ALWAYS AS ((quote->>'region_map_version_id')::uuid) STORED,
  ADD COLUMN trial_terms_version_id uuid GENERATED ALWAYS AS ((quote->>'trial_terms_version_id')::uuid) STORED;

CREATE FUNCTION public.platform_accepted_quote_json(q public.platform_accepted_quotes)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = pg_catalog SET timezone = 'UTC' AS $$
  SELECT jsonb_build_object('country',q.country,'active_students',q.active_students::text,
    'region',q.region,'currency',q.currency,'period',q.period,
    'period_starts_at',q.period_starts_at,'unit_minor',q.unit_minor::text,
    'minimum_minor',q.minimum_minor::text,'subtotal_minor',q.subtotal_minor::text,
    'amount_minor',q.amount_minor::text,'minimum_applied',q.minimum_applied,
    'tax',NULL,'prepaid',true,'all_modules',true,'setup_fee_minor','0','sms_pricing','at_cost',
    'price_list_version_id',q.price_list_version_id,
    'region_map_version_id',q.region_map_version_id,
    'trial_terms_version_id',q.trial_terms_version_id)
$$;
CREATE FUNCTION public.platform_accepted_quote_row(q public.platform_accepted_quotes)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = pg_catalog SET timezone = 'UTC' AS $$
  SELECT jsonb_build_object('id',q.id,'tenant_id',q.tenant_id,'school_id',q.school_id,
    'period_starts_at',q.period_starts_at,'period_ends_at',q.period_ends_at,
    'accepted_by',q.accepted_by,'accepted_at',q.accepted_at,
    'quote',public.platform_accepted_quote_json(q))
$$;
DO $$ BEGIN
  IF (SELECT count(*) FILTER (WHERE public.platform_accepted_quote_json(r) IS NOT DISTINCT FROM r.quote) FROM public.platform_accepted_quotes r)
      <> (SELECT count(*) FROM public.platform_accepted_quotes) THEN
    RAISE EXCEPTION 'typed pricing columns differ from the stored document in platform_accepted_quotes: % of % rows',
      (SELECT count(*) FILTER (WHERE NOT (public.platform_accepted_quote_json(r) IS NOT DISTINCT FROM r.quote)) FROM public.platform_accepted_quotes r),
      (SELECT count(*) FROM public.platform_accepted_quotes);
  END IF;
END $$;
ALTER TABLE public.platform_accepted_quotes
  ALTER COLUMN country DROP EXPRESSION,
  ALTER COLUMN active_students DROP EXPRESSION,
  ALTER COLUMN region DROP EXPRESSION,
  ALTER COLUMN currency DROP EXPRESSION,
  ALTER COLUMN period DROP EXPRESSION,
  ALTER COLUMN unit_minor DROP EXPRESSION,
  ALTER COLUMN minimum_minor DROP EXPRESSION,
  ALTER COLUMN subtotal_minor DROP EXPRESSION,
  ALTER COLUMN amount_minor DROP EXPRESSION,
  ALTER COLUMN minimum_applied DROP EXPRESSION,
  ALTER COLUMN price_list_version_id DROP EXPRESSION,
  ALTER COLUMN region_map_version_id DROP EXPRESSION,
  ALTER COLUMN trial_terms_version_id DROP EXPRESSION,
  DROP COLUMN quote;
ALTER TABLE public.platform_accepted_quotes
  ALTER COLUMN country SET NOT NULL,
  ALTER COLUMN active_students SET NOT NULL,
  ALTER COLUMN region SET NOT NULL,
  ALTER COLUMN currency SET NOT NULL,
  ALTER COLUMN period SET NOT NULL,
  ALTER COLUMN unit_minor SET NOT NULL,
  ALTER COLUMN minimum_minor SET NOT NULL,
  ALTER COLUMN subtotal_minor SET NOT NULL,
  ALTER COLUMN amount_minor SET NOT NULL,
  ALTER COLUMN minimum_applied SET NOT NULL,
  ALTER COLUMN price_list_version_id SET NOT NULL,
  ALTER COLUMN region_map_version_id SET NOT NULL,
  ALTER COLUMN trial_terms_version_id SET NOT NULL;

-- School offers: the stated terms as columns. The entitlements themselves are
-- on the commercial offer; the link keeps the digest that proves them.
ALTER TABLE public.platform_school_offers
  ADD COLUMN requested_valid_from timestamptz GENERATED ALWAYS AS (public.platform_pricing_instant(request->>'valid_from')) STORED,
  ADD COLUMN requested_valid_to timestamptz GENERATED ALWAYS AS (public.platform_pricing_instant(request->>'valid_to')) STORED,
  ADD COLUMN requested_entitlement_ends_at timestamptz GENERATED ALWAYS AS (public.platform_pricing_instant(request->>'entitlement_ends_at')) STORED,
  ADD COLUMN requested_tax_code varchar(50) GENERATED ALWAYS AS (request->>'tax_code') STORED,
  ADD COLUMN requested_tax_rate varchar(6) GENERATED ALWAYS AS (request->>'tax_rate') STORED,
  ADD COLUMN requested_terms_ref varchar(200) GENERATED ALWAYS AS (request->>'terms_ref') STORED,
  ADD COLUMN entitlements_digest varchar(64) GENERATED ALWAYS AS (public.platform_pricing_digest(request->'entitlements')) STORED,
  ADD COLUMN request_digest varchar(64) GENERATED ALWAYS AS (public.platform_pricing_digest(request)) STORED;
-- The request holds exactly these seven keys. Six become columns of the same
-- value; the entitlements stay on the commercial offer, so they must still be
-- there. Anything else would be lost with the document, so it stops the move.
CREATE FUNCTION public.platform_school_offer_request_kept(o public.platform_school_offers)
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog SET timezone = 'UTC' AS $$
  SELECT coalesce(
    o.request - ARRAY['valid_from','valid_to','entitlement_ends_at','tax_code','tax_rate','terms_ref','entitlements'] = '{}'::jsonb
    AND jsonb_typeof(o.request->'valid_from') = 'string'
    AND jsonb_typeof(o.request->'valid_to') = 'string'
    AND jsonb_typeof(o.request->'entitlement_ends_at') = 'string'
    AND o.requested_valid_from = public.platform_pricing_instant(o.request->>'valid_from')
    AND o.requested_valid_to = public.platform_pricing_instant(o.request->>'valid_to')
    AND o.requested_entitlement_ends_at = public.platform_pricing_instant(o.request->>'entitlement_ends_at')
    AND to_jsonb(o.requested_tax_code::text) = o.request->'tax_code'
    AND to_jsonb(o.requested_tax_rate::text) = o.request->'tax_rate'
    AND to_jsonb(o.requested_terms_ref::text) = o.request->'terms_ref'
    AND EXISTS (SELECT 1 FROM public.commercial_offers c
      WHERE c.id = o.offer_id AND c.tenant_id = o.tenant_id AND c.entitlements = o.request->'entitlements'),
    false)
$$;
DO $$ BEGIN
  IF (SELECT count(*) FILTER (WHERE public.platform_school_offer_request_kept(r)) FROM public.platform_school_offers r)
      <> (SELECT count(*) FROM public.platform_school_offers) THEN
    RAISE EXCEPTION 'typed pricing columns differ from the stored document in platform_school_offers: % of % rows',
      (SELECT count(*) FILTER (WHERE NOT public.platform_school_offer_request_kept(r)) FROM public.platform_school_offers r),
      (SELECT count(*) FROM public.platform_school_offers);
  END IF;
END $$;
DROP FUNCTION public.platform_school_offer_request_kept(public.platform_school_offers);
ALTER TABLE public.platform_school_offers
  ALTER COLUMN requested_valid_from DROP EXPRESSION,
  ALTER COLUMN requested_valid_to DROP EXPRESSION,
  ALTER COLUMN requested_entitlement_ends_at DROP EXPRESSION,
  ALTER COLUMN requested_tax_code DROP EXPRESSION,
  ALTER COLUMN requested_tax_rate DROP EXPRESSION,
  ALTER COLUMN requested_terms_ref DROP EXPRESSION,
  ALTER COLUMN entitlements_digest DROP EXPRESSION,
  ALTER COLUMN request_digest DROP EXPRESSION,
  DROP COLUMN request;
ALTER TABLE public.platform_school_offers
  ALTER COLUMN requested_valid_from SET NOT NULL,
  ALTER COLUMN requested_valid_to SET NOT NULL,
  ALTER COLUMN requested_entitlement_ends_at SET NOT NULL,
  ALTER COLUMN requested_tax_code SET NOT NULL,
  ALTER COLUMN requested_tax_rate SET NOT NULL,
  ALTER COLUMN requested_terms_ref SET NOT NULL,
  ALTER COLUMN entitlements_digest SET NOT NULL,
  ALTER COLUMN request_digest SET NOT NULL;

CREATE OR REPLACE FUNCTION public.platform_pricing_publish(kind text, effective timestamptz, payload jsonb, actor text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog SET timezone = 'UTC' AS $$
DECLARE result jsonb;
BEGIN
  IF kind IS NULL OR kind NOT IN ('price_list','region_map','trial_terms')
    OR effective IS NULL OR NOT isfinite(effective) OR effective < statement_timestamp()
    OR actor IS NULL OR length(actor) NOT BETWEEN 1 AND 200 THEN
    RAISE EXCEPTION 'Invalid pricing publication';
  END IF;
  PERFORM pg_advisory_xact_lock(135000, 1);
  IF EXISTS (
    SELECT 1 FROM (
      SELECT effective_at FROM public.platform_price_list_versions WHERE kind = 'price_list'
      UNION ALL SELECT effective_at FROM public.platform_region_map_versions WHERE kind = 'region_map'
      UNION ALL SELECT effective_at FROM public.platform_trial_term_versions WHERE kind = 'trial_terms') held
    WHERE held.effective_at = effective
  ) THEN RAISE EXCEPTION 'Pricing effective dates must increase: another version holds this instant'; END IF;
  IF kind = 'price_list' THEN
    INSERT INTO public.platform_price_list_versions(version,effective_at,published_by,
      kenya_currency,
      kenya_period,
      kenya_unit_minor,
      kenya_minimum_minor,
      africa_currency,
      africa_period,
      africa_unit_minor,
      africa_minimum_minor,
      world_currency,
      world_period,
      world_unit_minor,
      world_minimum_minor)
      VALUES ((SELECT coalesce(max(v.version), 0) + 1 FROM public.platform_price_list_versions v),
        effective, actor,
        payload->'KENYA'->>'currency',
        payload->'KENYA'->>'period',
        (payload->'KENYA'->>'unit_minor')::bigint,
        (payload->'KENYA'->>'minimum_minor')::bigint,
        payload->'AFRICA'->>'currency',
        payload->'AFRICA'->>'period',
        (payload->'AFRICA'->>'unit_minor')::bigint,
        (payload->'AFRICA'->>'minimum_minor')::bigint,
        payload->'WORLD'->>'currency',
        payload->'WORLD'->>'period',
        (payload->'WORLD'->>'unit_minor')::bigint,
        (payload->'WORLD'->>'minimum_minor')::bigint)
      RETURNING jsonb_build_object('id',id,'version',version,'effective_at',effective_at) INTO result;
  ELSIF kind = 'region_map' THEN
    INSERT INTO public.platform_region_map_versions(version,effective_at,published_by,
      kenya_countries,
      africa_countries,
      world_countries)
      VALUES ((SELECT coalesce(max(v.version), 0) + 1 FROM public.platform_region_map_versions v),
        effective, actor,
        public.platform_pricing_countries(payload, 'KENYA'),
        public.platform_pricing_countries(payload, 'AFRICA'),
        public.platform_pricing_countries(payload, 'WORLD'))
      RETURNING jsonb_build_object('id',id,'version',version,'effective_at',effective_at) INTO result;
  ELSE
    INSERT INTO public.platform_trial_term_versions(version,effective_at,published_by,
      length_days,
      sms_allowance)
      VALUES ((SELECT coalesce(max(v.version), 0) + 1 FROM public.platform_trial_term_versions v),
        effective, actor,
        (payload->>'length_days')::integer,
        (payload->>'sms_allowance')::integer)
      RETURNING jsonb_build_object('id',id,'version',version,'effective_at',effective_at) INTO result;
  END IF;
  RETURN result;
END $$;

CREATE OR REPLACE FUNCTION public.platform_pricing_public_prices(at_time timestamptz)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog SET timezone = 'UTC' AS $$
  SELECT jsonb_build_object(
    'price_list', (SELECT jsonb_build_object('id',id,'version',version,'effective_at',effective_at,'tax',NULL,'prices',public.platform_pricing_payload(platform_price_list_versions))
      FROM public.platform_price_list_versions
      JOIN public.platform_price_approvals a ON a.kind = 'price_list' AND a.version_id = platform_price_list_versions.id
      WHERE effective_at <= at_time AND effective_at <= now() ORDER BY version DESC LIMIT 1),
    'region_map', (SELECT jsonb_build_object('id',id,'version',version,'effective_at',effective_at,'tax',NULL,'countries',public.platform_pricing_payload(platform_region_map_versions))
      FROM public.platform_region_map_versions
      JOIN public.platform_price_approvals a ON a.kind = 'region_map' AND a.version_id = platform_region_map_versions.id
      WHERE effective_at <= at_time AND effective_at <= now() ORDER BY version DESC LIMIT 1),
    'trial_terms', (SELECT jsonb_build_object('id',id,'version',version,'effective_at',effective_at,'tax',NULL,'terms',public.platform_pricing_payload(platform_trial_term_versions))
      FROM public.platform_trial_term_versions
      JOIN public.platform_price_approvals a ON a.kind = 'trial_terms' AND a.version_id = platform_trial_term_versions.id
      WHERE effective_at <= at_time AND effective_at <= now() ORDER BY version DESC LIMIT 1)
  )
$$;

CREATE OR REPLACE FUNCTION public.platform_price_in_force()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog SET timezone = 'UTC' AS $$
  SELECT jsonb_build_object(
    'price_list', (SELECT jsonb_build_object('id',v.id,'version',v.version,'effective_at',v.effective_at,'tax',NULL,'prices',public.platform_pricing_payload(v))
      FROM public.platform_price_list_versions v JOIN public.platform_price_approvals a ON a.kind = 'price_list' AND a.version_id = v.id
      WHERE v.effective_at <= now() ORDER BY v.version DESC LIMIT 1),
    'region_map', (SELECT jsonb_build_object('id',v.id,'version',v.version,'effective_at',v.effective_at,'tax',NULL,'countries',public.platform_pricing_payload(v))
      FROM public.platform_region_map_versions v JOIN public.platform_price_approvals a ON a.kind = 'region_map' AND a.version_id = v.id
      WHERE v.effective_at <= now() ORDER BY v.version DESC LIMIT 1),
    'trial_terms', (SELECT jsonb_build_object('id',v.id,'version',v.version,'effective_at',v.effective_at,'tax',NULL,'terms',public.platform_pricing_payload(v))
      FROM public.platform_trial_term_versions v JOIN public.platform_price_approvals a ON a.kind = 'trial_terms' AND a.version_id = v.id
      WHERE v.effective_at <= now() ORDER BY v.version DESC LIMIT 1)
  )
$$;

CREATE OR REPLACE FUNCTION public.platform_price_version_rows(p_kind text)
RETURNS TABLE (row_id uuid, document jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog SET timezone = 'UTC' AS $$
  WITH published AS (
    SELECT id, version, effective_at, published_at,
      public.platform_pricing_payload(platform_price_list_versions) AS payload
      FROM public.platform_price_list_versions WHERE p_kind = 'price_list'
    UNION ALL SELECT id, version, effective_at, published_at,
      public.platform_pricing_payload(platform_region_map_versions) AS payload
      FROM public.platform_region_map_versions WHERE p_kind = 'region_map'
    UNION ALL SELECT id, version, effective_at, published_at,
      public.platform_pricing_payload(platform_trial_term_versions) AS payload
      FROM public.platform_trial_term_versions WHERE p_kind = 'trial_terms'
  ), approved AS (
    SELECT v.id, v.version, v.effective_at FROM published v
    JOIN public.platform_price_approvals a ON a.kind = p_kind AND a.version_id = v.id
  )
  SELECT d.id, jsonb_build_object('id',d.id,'kind',d.kind,
      'state',CASE WHEN a.draft_id IS NULL THEN 'draft'
        WHEN EXISTS (SELECT 1 FROM approved mine JOIN approved later
            ON later.version > mine.version AND later.effective_at < mine.effective_at
          WHERE mine.id = a.version_id) THEN 'superseded'
        ELSE 'approved' END,
      'effective_at',d.effective_at,'payload',public.platform_pricing_payload(d),'drafted_by',d.drafted_by,
      'drafted_at',d.drafted_at,'approved_by',a.approved_by,'approved_at',a.approved_at,
      'version_id',a.version_id)
    FROM public.platform_price_drafts d
    LEFT JOIN public.platform_price_approvals a ON a.draft_id = d.id
    WHERE d.kind = p_kind
  UNION ALL
  SELECT v.id, jsonb_build_object('id',v.id,'kind',p_kind,'state','unapproved',
      'effective_at',v.effective_at,'payload',v.payload,'drafted_by',NULL,
      'drafted_at',v.published_at,'approved_by',NULL,'approved_at',NULL,'version_id',v.id)
    FROM published v
    WHERE NOT EXISTS (SELECT 1 FROM public.platform_price_approvals a WHERE a.kind = p_kind AND a.version_id = v.id)
$$;

CREATE OR REPLACE FUNCTION public.platform_price_draft(p_kind text, p_effective timestamptz, p_payload jsonb, p_actor uuid, p_intent text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog SET timezone = 'UTC' AS $$
DECLARE prior public.platform_price_drafts; created uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(223211, 1);
  SELECT * INTO prior FROM public.platform_price_drafts WHERE intent_id = p_intent;
  IF FOUND THEN
    IF prior.drafted_by <> p_actor OR prior.kind IS DISTINCT FROM p_kind
      OR prior.effective_at IS DISTINCT FROM p_effective OR public.platform_pricing_payload(prior) IS DISTINCT FROM p_payload THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'intent_conflict');
    END IF;
    created := prior.id;
  ELSE
    IF p_kind IS NULL OR NOT public.platform_pricing_valid_payload(p_kind, p_payload) THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'invalid_payload');
    END IF;
    IF p_effective IS NULL OR NOT isfinite(p_effective) OR p_effective <= now() THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'effective_in_past');
    END IF;
    INSERT INTO public.platform_price_drafts(kind, effective_at, drafted_by, intent_id,
      kenya_currency,
      kenya_period,
      kenya_unit_minor,
      kenya_minimum_minor,
      africa_currency,
      africa_period,
      africa_unit_minor,
      africa_minimum_minor,
      world_currency,
      world_period,
      world_unit_minor,
      world_minimum_minor,
      kenya_countries,
      africa_countries,
      world_countries,
      length_days,
      sms_allowance)
      VALUES (p_kind, p_effective, p_actor, p_intent,
      CASE WHEN p_kind = 'price_list' THEN p_payload->'KENYA'->>'currency' END,
      CASE WHEN p_kind = 'price_list' THEN p_payload->'KENYA'->>'period' END,
      CASE WHEN p_kind = 'price_list' THEN (p_payload->'KENYA'->>'unit_minor')::bigint END,
      CASE WHEN p_kind = 'price_list' THEN (p_payload->'KENYA'->>'minimum_minor')::bigint END,
      CASE WHEN p_kind = 'price_list' THEN p_payload->'AFRICA'->>'currency' END,
      CASE WHEN p_kind = 'price_list' THEN p_payload->'AFRICA'->>'period' END,
      CASE WHEN p_kind = 'price_list' THEN (p_payload->'AFRICA'->>'unit_minor')::bigint END,
      CASE WHEN p_kind = 'price_list' THEN (p_payload->'AFRICA'->>'minimum_minor')::bigint END,
      CASE WHEN p_kind = 'price_list' THEN p_payload->'WORLD'->>'currency' END,
      CASE WHEN p_kind = 'price_list' THEN p_payload->'WORLD'->>'period' END,
      CASE WHEN p_kind = 'price_list' THEN (p_payload->'WORLD'->>'unit_minor')::bigint END,
      CASE WHEN p_kind = 'price_list' THEN (p_payload->'WORLD'->>'minimum_minor')::bigint END,
      CASE WHEN p_kind = 'region_map' THEN public.platform_pricing_countries(p_payload, 'KENYA') END,
      CASE WHEN p_kind = 'region_map' THEN public.platform_pricing_countries(p_payload, 'AFRICA') END,
      CASE WHEN p_kind = 'region_map' THEN public.platform_pricing_countries(p_payload, 'WORLD') END,
      CASE WHEN p_kind = 'trial_terms' THEN (p_payload->>'length_days')::integer END,
      CASE WHEN p_kind = 'trial_terms' THEN (p_payload->>'sms_allowance')::integer END) RETURNING id INTO created;
  END IF;
  RETURN jsonb_build_object('ok', true, 'document',
    (SELECT document FROM public.platform_price_version_rows(p_kind) WHERE row_id = created));
END $$;

CREATE OR REPLACE FUNCTION public.platform_price_approve(p_draft uuid, p_actor uuid, p_intent text, p_replaces uuid[])
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog SET timezone = 'UTC' AS $$
DECLARE prior public.platform_price_approvals; draft public.platform_price_drafts; published jsonb;
  cancelled uuid[]; stated uuid[];
BEGIN
  PERFORM pg_advisory_xact_lock(223211, 1);
  SELECT * INTO prior FROM public.platform_price_approvals WHERE intent_id = p_intent;
  IF FOUND AND (prior.draft_id <> p_draft OR prior.approved_by <> p_actor) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'intent_conflict');
  END IF;
  SELECT * INTO draft FROM public.platform_price_drafts WHERE id = p_draft;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'reason', 'not_found'); END IF;
  IF prior.draft_id IS NULL THEN
    IF draft.drafted_by = p_actor THEN RETURN jsonb_build_object('ok', false, 'reason', 'same_person'); END IF;
    IF EXISTS (SELECT 1 FROM public.platform_price_approvals WHERE draft_id = p_draft) THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'already_approved');
    END IF;
    IF draft.effective_at < statement_timestamp() THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'effective_in_past');
    END IF;
    IF EXISTS (
      SELECT 1 FROM public.platform_price_version_rows(draft.kind) v
      WHERE v.row_id <> draft.id AND v.document->>'version_id' IS NOT NULL
        AND (v.document->>'effective_at')::timestamptz = draft.effective_at
    ) THEN RETURN jsonb_build_object('ok', false, 'reason', 'effective_not_later'); END IF;
    IF EXISTS (
      SELECT 1 FROM public.platform_price_version_rows(draft.kind) v
      WHERE v.document->>'approved_at' IS NOT NULL
        AND (v.document->>'effective_at')::timestamptz > draft.effective_at
        AND (v.document->>'approved_at')::timestamptz >= draft.drafted_at
    ) THEN RETURN jsonb_build_object('ok', false, 'reason', 'effective_not_later'); END IF;
    -- What this approval would cancel: approved, not already replaced, and
    -- scheduled after the time this draft takes effect.
    SELECT coalesce(array_agg((v.document->>'version_id')::uuid ORDER BY (v.document->>'version_id')::uuid), '{}')
      INTO cancelled
      FROM public.platform_price_version_rows(draft.kind) v
      WHERE v.document->>'state' = 'approved'
        AND (v.document->>'effective_at')::timestamptz > draft.effective_at;
    SELECT coalesce(array_agg(DISTINCT named ORDER BY named), '{}') INTO stated
      FROM unnest(p_replaces) AS named;
    IF stated IS DISTINCT FROM cancelled THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'supersedes_not_stated', 'would_supersede', to_jsonb(cancelled));
    END IF;
    published := public.platform_pricing_publish(draft.kind, draft.effective_at,
      public.platform_pricing_payload(draft), p_actor::text);
    INSERT INTO public.platform_price_approvals(draft_id, drafted_by, approved_by, intent_id, kind, version_id)
      VALUES (draft.id, draft.drafted_by, p_actor, p_intent, draft.kind, (published->>'id')::uuid);
  END IF;
  RETURN jsonb_build_object('ok', true, 'document',
    (SELECT document FROM public.platform_price_version_rows(draft.kind) WHERE row_id = draft.id));
END $$;

CREATE OR REPLACE FUNCTION public.platform_pricing_accept(tenant uuid, school uuid, country text, students numeric,
  period_start timestamptz, period_end timestamptz, expected jsonb, actor text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog SET timezone = 'UTC' AS $$
DECLARE calculated jsonb; stored public.platform_accepted_quotes;
BEGIN
  PERFORM 1 FROM public.schools WHERE id = school AND tenant_id = tenant FOR KEY SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pricing school scope denied'; END IF;
  IF period_end IS NULL OR NOT isfinite(period_end) OR period_end <= period_start THEN
    RAISE EXCEPTION 'Invalid pricing period'; END IF;
  SELECT * INTO stored FROM public.platform_accepted_quotes
    WHERE tenant_id = tenant AND school_id = school AND period_starts_at = period_start;
  IF FOUND THEN
    IF public.platform_accepted_quote_json(stored) IS DISTINCT FROM expected OR stored.period_ends_at <> period_end
      OR stored.accepted_by IS DISTINCT FROM actor THEN RAISE EXCEPTION 'Accepted pricing conflict'; END IF;
    RETURN public.platform_accepted_quote_row(stored);
  END IF;
  calculated := public.platform_pricing_quote(country, students, period_start);
  IF expected IS DISTINCT FROM calculated THEN RAISE EXCEPTION 'Pricing reconfirmation required'; END IF;
  INSERT INTO public.platform_accepted_quotes(tenant_id,school_id,period_starts_at,period_ends_at,accepted_by,
      country,active_students,region,currency,period,unit_minor,minimum_minor,
      subtotal_minor,amount_minor,minimum_applied,
      price_list_version_id,region_map_version_id,trial_terms_version_id)
    VALUES (tenant,school,period_start,period_end,actor,
      calculated->>'country',(calculated->>'active_students')::bigint,calculated->>'region',
      calculated->>'currency',calculated->>'period',(calculated->>'unit_minor')::bigint,
      (calculated->>'minimum_minor')::bigint,(calculated->>'subtotal_minor')::bigint,
      (calculated->>'amount_minor')::bigint,(calculated->>'minimum_applied')::boolean,
      (calculated->>'price_list_version_id')::uuid,
      (calculated->>'region_map_version_id')::uuid,(calculated->>'trial_terms_version_id')::uuid)
    ON CONFLICT (tenant_id,school_id,period_starts_at) DO NOTHING;
  SELECT * INTO STRICT stored FROM public.platform_accepted_quotes
    WHERE tenant_id = tenant AND school_id = school AND period_starts_at = period_start;
  IF public.platform_accepted_quote_json(stored) <> calculated OR stored.period_ends_at <> period_end OR stored.accepted_by <> actor THEN
    RAISE EXCEPTION 'Accepted pricing conflict'; END IF;
  RETURN public.platform_accepted_quote_row(stored);
END $$;

CREATE OR REPLACE FUNCTION public.platform_pricing_accepted(tenant uuid, school uuid, period_start timestamptz)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog SET timezone = 'UTC' AS $$
  SELECT public.platform_accepted_quote_row(q) FROM public.platform_accepted_quotes q
    WHERE q.tenant_id = tenant AND q.school_id = school AND q.period_starts_at = period_start
$$;

CREATE OR REPLACE FUNCTION public.platform_school_offer_draft(p_school uuid, p_actor uuid, p_intent text, p_request jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog SET timezone = 'UTC' AS $$
DECLARE prior public.platform_school_offers; scope record; tenant record; prices jsonb; price jsonb;
  region text; students bigint; amount numeric; key text; next_version integer; created uuid;
  starts timestamptz; ends timestamptz; entitlement_end timestamptz;
BEGIN
  PERFORM pg_advisory_xact_lock(223211, 2);
  SELECT * INTO prior FROM public.platform_school_offers WHERE intent_id = p_intent;
  IF FOUND THEN
    IF prior.school_id <> p_school OR prior.drafted_by <> p_actor OR prior.request_digest IS DISTINCT FROM public.platform_pricing_digest(p_request) THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'intent_conflict');
    END IF;
    RETURN jsonb_build_object('ok', true, 'document', public.platform_school_offer_view(prior.offer_id));
  END IF;
  SELECT s.tenant_id, s.organization_id INTO scope FROM public.schools s
    WHERE s.id = p_school AND s.archived_at IS NULL AND s.is_active IS DISTINCT FROM false FOR KEY SHARE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'reason', 'not_found'); END IF;
  IF EXISTS (SELECT 1 FROM public.schools o WHERE o.tenant_id = scope.tenant_id AND o.id <> p_school
      AND o.archived_at IS NULL) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'school_scope_ambiguous');
  END IF;
  SELECT t.country_code, t.currency INTO STRICT tenant FROM public.tenants t WHERE t.id = scope.tenant_id;
  prices := public.platform_price_in_force();
  IF prices->'price_list' = 'null'::jsonb OR prices->'region_map' = 'null'::jsonb
    OR prices->'trial_terms' = 'null'::jsonb THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'no_approved_price_version');
  END IF;
  region := prices->'region_map'->'countries'->>tenant.country_code;
  price := prices->'price_list'->'prices'->region;
  IF region IS NULL OR price IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'country_unpriced');
  END IF;
  IF tenant.currency IS DISTINCT FROM price->>'currency' THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'currency_mismatch');
  END IF;
  SELECT count(DISTINCT e.student_id) INTO students
    FROM public.student_enrollments e
    JOIN public.students st ON st.id = e.student_id AND st.tenant_id = e.tenant_id
    WHERE e.tenant_id = scope.tenant_id AND st.organization_id = scope.organization_id
      AND e.status IN ('enrolled','active')
      AND e.deleted_at IS NULL AND st.deleted_at IS NULL;
  amount := greatest((price->>'unit_minor')::numeric * students, (price->>'minimum_minor')::numeric);
  -- commercial_offers.price_amount is numeric(14,2): both priced currencies have two minor digits.
  IF amount > 99999999999999 THEN RETURN jsonb_build_object('ok', false, 'reason', 'amount_out_of_range'); END IF;
  starts := (p_request->>'valid_from')::timestamptz;
  ends := (p_request->>'valid_to')::timestamptz;
  entitlement_end := (p_request->>'entitlement_ends_at')::timestamptz;
  IF starts IS NULL OR ends IS NULL OR entitlement_end IS NULL OR ends <= starts OR ends <= now()
    OR entitlement_end <= starts OR entitlement_end <= now() THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_window');
  END IF;
  IF coalesce(length(p_request->>'tax_code'), 0) NOT BETWEEN 1 AND 50
    OR coalesce(p_request->>'tax_rate', '') !~ '^0(\.\d{1,4})?$'
    OR jsonb_typeof(p_request->'entitlements') IS DISTINCT FROM 'object'
    OR coalesce(length(p_request->>'terms_ref'), 0) NOT BETWEEN 3 AND 200 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_terms');
  END IF;
  key := 'price-list-' || replace(p_school::text, '-', '');
  SELECT coalesce(max(version), 0) + 1 INTO next_version FROM public.commercial_offers WHERE offer_key = key;
  INSERT INTO public.commercial_offers(offer_key, version, plan_code, tenant_id, country_code, currency,
      price_amount, billing_period, tax_code, tax_rate, entitlements, terms_ref, state, authored_by,
      valid_from, valid_to, entitlement_ends_at, intent_id, request_digest)
    VALUES (key, next_version, 'price-list-v' || (prices->'price_list'->>'version'), scope.tenant_id,
      tenant.country_code, price->>'currency', (amount / 100)::numeric(14,2), price->>'period',
      p_request->>'tax_code', (p_request->>'tax_rate')::numeric, p_request->'entitlements',
      p_request->>'terms_ref', 'draft', p_actor, starts, ends, entitlement_end,
      'price-list:' || gen_random_uuid()::text,
      encode(sha256(convert_to(p_request::text, 'UTF8')), 'hex'))
    RETURNING id INTO created;
  INSERT INTO public.platform_school_offers(offer_id, tenant_id, school_id, price_list_version_id,
      region_map_version_id, trial_terms_version_id, active_students, amount_minor, currency,
      requested_valid_from, requested_valid_to, requested_entitlement_ends_at, requested_tax_code,
      requested_tax_rate, requested_terms_ref, entitlements_digest, request_digest, drafted_by, intent_id)
    VALUES (created, scope.tenant_id, p_school, (prices->'price_list'->>'id')::uuid,
      (prices->'region_map'->>'id')::uuid, (prices->'trial_terms'->>'id')::uuid, students, amount,
      price->>'currency', starts, ends, entitlement_end, p_request->>'tax_code', p_request->>'tax_rate',
      p_request->>'terms_ref', public.platform_pricing_digest(p_request->'entitlements'),
      public.platform_pricing_digest(p_request), p_actor, p_intent);
  INSERT INTO public.audit_logs(tenant_id, user_id, action, resource_type, resource_id, changes, status)
    VALUES (scope.tenant_id, p_actor, 'PLATFORM_SCHOOL_OFFER_DRAFT', 'commercial_offers', created,
      jsonb_build_object('school_id', p_school, 'price_list_version_id', prices->'price_list'->>'id'), 'success');
  RETURN jsonb_build_object('ok', true, 'document', public.platform_school_offer_view(created));
END $$;

CREATE OR REPLACE FUNCTION public.platform_school_offer_approve(p_offer uuid, p_actor uuid, p_intent text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog SET timezone = 'UTC' AS $$
DECLARE prior public.platform_school_offer_approvals; link public.platform_school_offers;
  offer public.commercial_offers; prices jsonb; tenant record; region text;
BEGIN
  PERFORM pg_advisory_xact_lock(223211, 2);
  SELECT * INTO prior FROM public.platform_school_offer_approvals WHERE intent_id = p_intent;
  IF FOUND THEN
    IF prior.offer_id <> p_offer OR prior.approved_by <> p_actor THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'intent_conflict');
    END IF;
    RETURN jsonb_build_object('ok', true, 'document', public.platform_school_offer_view(p_offer));
  END IF;
  SELECT * INTO link FROM public.platform_school_offers WHERE offer_id = p_offer;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'reason', 'not_found'); END IF;
  SELECT * INTO STRICT offer FROM public.commercial_offers
    WHERE id = p_offer AND tenant_id = link.tenant_id FOR UPDATE;
  IF link.drafted_by = p_actor OR offer.authored_by = p_actor THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'same_person');
  END IF;
  IF offer.state <> 'draft' THEN RETURN jsonb_build_object('ok', false, 'reason', 'not_draft'); END IF;
  -- What the draft checked about the school and its tenant still has to hold.
  SELECT t.country_code, t.currency INTO STRICT tenant FROM public.tenants t WHERE t.id = link.tenant_id FOR SHARE;
  PERFORM 1 FROM public.schools s WHERE s.id = link.school_id AND s.tenant_id = link.tenant_id
    AND s.archived_at IS NULL AND s.is_active IS DISTINCT FROM false FOR SHARE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'reason', 'school_unavailable'); END IF;
  IF EXISTS (SELECT 1 FROM public.schools o WHERE o.tenant_id = link.tenant_id AND o.id <> link.school_id
      AND o.archived_at IS NULL) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'school_scope_ambiguous');
  END IF;
  IF tenant.currency IS DISTINCT FROM link.currency THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'currency_mismatch');
  END IF;
  IF tenant.country_code IS DISTINCT FROM offer.country_code THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'country_changed');
  END IF;
  prices := public.platform_price_in_force();
  IF prices->'price_list' = 'null'::jsonb OR prices->'region_map' = 'null'::jsonb
    OR prices->'trial_terms' = 'null'::jsonb THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'no_approved_price_version');
  END IF;
  IF (prices->'price_list'->>'id')::uuid <> link.price_list_version_id
    OR (prices->'region_map'->>'id')::uuid <> link.region_map_version_id
    OR (prices->'trial_terms'->>'id')::uuid <> link.trial_terms_version_id THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'price_superseded');
  END IF;
  -- The draft row is editable until approval: approve only what was priced
  -- (the append-only link) and stated (its stored terms).
  region := prices->'region_map'->'countries'->>offer.country_code;
  IF offer.offer_key IS DISTINCT FROM 'price-list-' || replace(link.school_id::text, '-', '')
    OR offer.plan_code IS DISTINCT FROM 'price-list-v' || (prices->'price_list'->>'version')
    OR offer.currency IS DISTINCT FROM link.currency
    OR offer.price_amount IS DISTINCT FROM (link.amount_minor / 100)::numeric(14,2)
    OR offer.billing_period IS DISTINCT FROM prices->'price_list'->'prices'->region->>'period'
    OR offer.cohort IS NOT NULL
    OR offer.trial_days IS NOT NULL
    OR offer.trial_conversion IS NOT NULL
    OR offer.tax_code IS DISTINCT FROM link.requested_tax_code
    OR offer.tax_rate IS DISTINCT FROM link.requested_tax_rate::numeric(6,4)
    OR public.platform_pricing_digest(offer.entitlements) IS DISTINCT FROM link.entitlements_digest
    OR offer.terms_ref IS DISTINCT FROM link.requested_terms_ref
    OR offer.valid_from IS DISTINCT FROM link.requested_valid_from
    OR offer.valid_to IS DISTINCT FROM link.requested_valid_to
    OR offer.entitlement_ends_at IS DISTINCT FROM link.requested_entitlement_ends_at THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'offer_altered');
  END IF;
  IF offer.valid_to <= now() OR offer.entitlement_ends_at <= now() THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_window');
  END IF;
  INSERT INTO public.platform_school_offer_approvals(offer_id, tenant_id, approved_by, intent_id)
    VALUES (p_offer, link.tenant_id, p_actor, p_intent);
  UPDATE public.commercial_offers SET state = 'approved', approved_by = p_actor, approved_at = now()
    WHERE id = p_offer AND tenant_id = link.tenant_id AND state = 'draft';
  INSERT INTO public.audit_logs(tenant_id, user_id, action, resource_type, resource_id, changes, status)
    VALUES (link.tenant_id, p_actor, 'PLATFORM_SCHOOL_OFFER_APPROVE', 'commercial_offers', p_offer,
      jsonb_build_object('school_id', link.school_id, 'drafted_by', link.drafted_by), 'success');
  RETURN jsonb_build_object('ok', true, 'document', public.platform_school_offer_view(p_offer));
END $$;

REVOKE ALL ON FUNCTION public.platform_pricing_countries(jsonb,text),
  public.platform_pricing_digest(jsonb),
  public.platform_pricing_instant(text),
  public.platform_pricing_price_json(text,text,bigint,bigint),
  public.platform_pricing_list_json(text,text,bigint,bigint,text,text,bigint,bigint,text,text,bigint,bigint),
  public.platform_pricing_map_json(text[],text[],text[]),
  public.platform_pricing_trial_json(integer,integer),
  public.platform_pricing_payload(public.platform_price_list_versions),
  public.platform_pricing_payload(public.platform_region_map_versions),
  public.platform_pricing_payload(public.platform_trial_term_versions),
  public.platform_pricing_payload(public.platform_price_drafts),
  public.platform_accepted_quote_json(public.platform_accepted_quotes),
  public.platform_accepted_quote_row(public.platform_accepted_quotes)
  FROM PUBLIC, anon, authenticated, service_role;
COMMIT;
