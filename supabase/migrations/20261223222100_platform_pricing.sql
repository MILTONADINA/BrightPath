--   platform_price_list_versions  PLATFORM_CATALOGUE  owner: platform-pricing
--   platform_region_map_versions  PLATFORM_CATALOGUE  owner: platform-pricing
--   platform_trial_term_versions  PLATFORM_CATALOGUE  owner: platform-pricing
--   platform_pricing_publications  PLATFORM_CATALOGUE  owner: platform-pricing
-- Practice-only candidate for G11 / BP-SAAS-CATALOG-001; no release admission.
-- platform_price_list_versions, platform_region_map_versions,
-- platform_trial_term_versions, platform_pricing_publications: closed class
-- PLATFORM_CATALOGUE, global server-selected scope, never caller tenant scope.
-- platform_accepted_quotes: tenant + school scoped retained commercial history.
-- Browser roles have no direct access. Only the backend publisher port may call
-- publication after independent operator authority/elevation; this migration
-- does not grant an operator capability or enable any route.
-- Forward recovery: retain accepted quotes and publication history; correct
-- candidate pricing only by publishing a new future-effective version.
BEGIN;

CREATE FUNCTION public.platform_pricing_valid_payload(kind text, payload jsonb)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path = pg_catalog AS $$
DECLARE item record; amount text;
BEGIN
  IF jsonb_typeof(payload) IS DISTINCT FROM 'object' THEN RETURN false; END IF;
  IF kind = 'price_list' THEN
    IF (SELECT count(*) FROM jsonb_object_keys(payload)) <> 3
       OR NOT payload ?& ARRAY['KENYA','AFRICA','WORLD'] THEN RETURN false; END IF;
    FOR item IN SELECT * FROM jsonb_each(payload) LOOP
      IF jsonb_typeof(item.value) IS DISTINCT FROM 'object'
        OR (SELECT count(*) FROM jsonb_object_keys(item.value)) <> 8
        OR NOT item.value ?& ARRAY['currency','period','unit_minor','minimum_minor',
          'prepaid','all_modules','setup_fee_minor','sms_pricing']
        OR item.value->'prepaid' IS DISTINCT FROM 'true'::jsonb
        OR item.value->'all_modules' IS DISTINCT FROM 'true'::jsonb
        OR item.value->'setup_fee_minor' IS DISTINCT FROM '"0"'::jsonb
        OR item.value->'sms_pricing' IS DISTINCT FROM '"at_cost"'::jsonb
        OR item.value->>'currency' NOT IN ('KES','USD')
        OR item.value->>'period' NOT IN ('term','month') THEN RETURN false; END IF;
      FOR amount IN SELECT item.value->>'unit_minor' UNION ALL SELECT item.value->>'minimum_minor' LOOP
        IF amount IS NULL OR amount !~ '^[1-9][0-9]{0,17}$' THEN RETURN false; END IF;
      END LOOP;
      IF jsonb_typeof(item.value->'unit_minor') <> 'string'
        OR jsonb_typeof(item.value->'minimum_minor') <> 'string'
        OR jsonb_typeof(item.value->'currency') <> 'string'
        OR jsonb_typeof(item.value->'period') <> 'string' THEN RETURN false; END IF;
    END LOOP;
  ELSIF kind = 'region_map' THEN
    IF NOT payload ? 'KE' OR payload->>'KE' <> 'KENYA' THEN RETURN false; END IF;
    FOR item IN SELECT * FROM jsonb_each(payload) LOOP
      IF item.key !~ '^[A-Z]{2}$' OR jsonb_typeof(item.value) <> 'string'
        OR item.value #>> '{}' NOT IN ('KENYA','AFRICA','WORLD') THEN RETURN false; END IF;
    END LOOP;
  ELSIF kind = 'trial_terms' THEN
    IF (SELECT count(*) FROM jsonb_object_keys(payload)) <> 2
      OR NOT payload ?& ARRAY['length_days','sms_allowance']
      OR jsonb_typeof(payload->'length_days') <> 'number'
      OR jsonb_typeof(payload->'sms_allowance') <> 'number'
      OR payload->>'length_days' !~ '^[1-9][0-9]{0,3}$'
      OR payload->>'sms_allowance' !~ '^(0|[1-9][0-9]{0,8})$' THEN RETURN false; END IF;
  ELSE RETURN false;
  END IF;
  RETURN true;
END $$;

CREATE TABLE public.platform_price_list_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version integer NOT NULL UNIQUE CHECK (version > 0),
  effective_at timestamptz NOT NULL UNIQUE CHECK (isfinite(effective_at)),
  published_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  published_by text NOT NULL CHECK (length(published_by) BETWEEN 1 AND 200),
  tax jsonb CHECK (tax IS NULL), -- unspecified, NOT an assumed zero tax rate
  payload jsonb NOT NULL CHECK (public.platform_pricing_valid_payload('price_list', payload))
);
CREATE TABLE public.platform_region_map_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version integer NOT NULL UNIQUE CHECK (version > 0),
  effective_at timestamptz NOT NULL UNIQUE CHECK (isfinite(effective_at)),
  published_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  published_by text NOT NULL CHECK (length(published_by) BETWEEN 1 AND 200),
  tax jsonb CHECK (tax IS NULL),
  payload jsonb NOT NULL CHECK (public.platform_pricing_valid_payload('region_map', payload))
);
CREATE TABLE public.platform_trial_term_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version integer NOT NULL UNIQUE CHECK (version > 0),
  effective_at timestamptz NOT NULL UNIQUE CHECK (isfinite(effective_at)),
  published_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  published_by text NOT NULL CHECK (length(published_by) BETWEEN 1 AND 200),
  tax jsonb CHECK (tax IS NULL),
  payload jsonb NOT NULL CHECK (public.platform_pricing_valid_payload('trial_terms', payload))
);
CREATE TABLE public.platform_pricing_publications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('price_list','region_map','trial_terms')),
  version_id uuid NOT NULL,
  version integer NOT NULL,
  published_by text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (kind, version_id)
);
CREATE TABLE public.platform_accepted_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  period_starts_at timestamptz NOT NULL CHECK (isfinite(period_starts_at)),
  period_ends_at timestamptz NOT NULL CHECK (isfinite(period_ends_at) AND period_ends_at > period_starts_at),
  accepted_by text NOT NULL CHECK (length(accepted_by) BETWEEN 1 AND 200),
  accepted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  quote jsonb NOT NULL CHECK (jsonb_typeof(quote) = 'object'),
  UNIQUE (tenant_id, school_id, period_starts_at)
);

CREATE FUNCTION public.platform_pricing_immutable()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN RAISE EXCEPTION 'Published pricing and accepted quotes are immutable'; END $$;
CREATE FUNCTION public.platform_pricing_publication_audit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  INSERT INTO public.platform_pricing_publications(kind, version_id, version, published_by)
    VALUES (TG_ARGV[0], NEW.id, NEW.version, NEW.published_by);
  RETURN NEW;
END $$;

-- Static DDL keeps every RLS, ACL and history guard visible to migration review.
ALTER TABLE public.platform_price_list_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_region_map_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_trial_term_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_pricing_publications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_accepted_quotes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.platform_price_list_versions, public.platform_region_map_versions,
  public.platform_trial_term_versions, public.platform_pricing_publications,
  public.platform_accepted_quotes FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.platform_price_list_versions, public.platform_region_map_versions,
  public.platform_trial_term_versions, public.platform_pricing_publications,
  public.platform_accepted_quotes TO service_role;
CREATE POLICY pricing_backend_only ON public.platform_price_list_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY pricing_backend_only ON public.platform_region_map_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY pricing_backend_only ON public.platform_trial_term_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY pricing_backend_only ON public.platform_pricing_publications
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY pricing_backend_only ON public.platform_accepted_quotes
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE TRIGGER pricing_no_rewrite BEFORE UPDATE OR DELETE ON public.platform_price_list_versions
  FOR EACH ROW EXECUTE FUNCTION public.platform_pricing_immutable();
CREATE TRIGGER pricing_no_rewrite BEFORE UPDATE OR DELETE ON public.platform_region_map_versions
  FOR EACH ROW EXECUTE FUNCTION public.platform_pricing_immutable();
CREATE TRIGGER pricing_no_rewrite BEFORE UPDATE OR DELETE ON public.platform_trial_term_versions
  FOR EACH ROW EXECUTE FUNCTION public.platform_pricing_immutable();
CREATE TRIGGER pricing_no_rewrite BEFORE UPDATE OR DELETE ON public.platform_pricing_publications
  FOR EACH ROW EXECUTE FUNCTION public.platform_pricing_immutable();
CREATE TRIGGER pricing_no_rewrite BEFORE UPDATE OR DELETE ON public.platform_accepted_quotes
  FOR EACH ROW EXECUTE FUNCTION public.platform_pricing_immutable();
CREATE TRIGGER pricing_no_truncate BEFORE TRUNCATE ON public.platform_price_list_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.platform_pricing_immutable();
CREATE TRIGGER pricing_no_truncate BEFORE TRUNCATE ON public.platform_region_map_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.platform_pricing_immutable();
CREATE TRIGGER pricing_no_truncate BEFORE TRUNCATE ON public.platform_trial_term_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.platform_pricing_immutable();
CREATE TRIGGER pricing_no_truncate BEFORE TRUNCATE ON public.platform_pricing_publications
  FOR EACH STATEMENT EXECUTE FUNCTION public.platform_pricing_immutable();
CREATE TRIGGER pricing_no_truncate BEFORE TRUNCATE ON public.platform_accepted_quotes
  FOR EACH STATEMENT EXECUTE FUNCTION public.platform_pricing_immutable();
CREATE TRIGGER pricing_publication_audit AFTER INSERT ON public.platform_price_list_versions
  FOR EACH ROW EXECUTE FUNCTION public.platform_pricing_publication_audit('price_list');
CREATE TRIGGER pricing_publication_audit AFTER INSERT ON public.platform_region_map_versions
  FOR EACH ROW EXECUTE FUNCTION public.platform_pricing_publication_audit('region_map');
CREATE TRIGGER pricing_publication_audit AFTER INSERT ON public.platform_trial_term_versions
  FOR EACH ROW EXECUTE FUNCTION public.platform_pricing_publication_audit('trial_terms');

-- All publication is append-only, serialized, forward-effective and atomic with
-- its audit. A failed audit rolls back the publication. No draft/edit API exists.
CREATE FUNCTION public.platform_pricing_publish(kind text, effective timestamptz, payload jsonb, actor text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog SET timezone = 'UTC' AS $$
DECLARE last_version integer; last_effective timestamptz; result jsonb;
BEGIN
  IF kind IS NULL OR kind NOT IN ('price_list','region_map','trial_terms') OR effective IS NULL OR NOT isfinite(effective) OR effective < statement_timestamp()
    OR actor IS NULL OR length(actor) NOT BETWEEN 1 AND 200 THEN
    RAISE EXCEPTION 'Invalid pricing publication';
  END IF;
  PERFORM pg_advisory_xact_lock(135000, 1);
  IF kind = 'price_list' THEN
    SELECT v.version, v.effective_at INTO last_version, last_effective
      FROM public.platform_price_list_versions v ORDER BY v.version DESC LIMIT 1;
    IF effective <= last_effective THEN RAISE EXCEPTION 'Pricing effective dates must increase'; END IF;
    INSERT INTO public.platform_price_list_versions(version,effective_at,published_by,payload,tax)
      VALUES (coalesce(last_version, 0) + 1, effective, actor, payload, NULL)
      RETURNING jsonb_build_object('id',id,'version',version,'effective_at',effective_at) INTO result;
  ELSIF kind = 'region_map' THEN
    SELECT v.version, v.effective_at INTO last_version, last_effective
      FROM public.platform_region_map_versions v ORDER BY v.version DESC LIMIT 1;
    IF effective <= last_effective THEN RAISE EXCEPTION 'Pricing effective dates must increase'; END IF;
    INSERT INTO public.platform_region_map_versions(version,effective_at,published_by,payload,tax)
      VALUES (coalesce(last_version, 0) + 1, effective, actor, payload, NULL)
      RETURNING jsonb_build_object('id',id,'version',version,'effective_at',effective_at) INTO result;
  ELSE
    SELECT v.version, v.effective_at INTO last_version, last_effective
      FROM public.platform_trial_term_versions v ORDER BY v.version DESC LIMIT 1;
    IF effective <= last_effective THEN RAISE EXCEPTION 'Pricing effective dates must increase'; END IF;
    INSERT INTO public.platform_trial_term_versions(version,effective_at,published_by,payload,tax)
      VALUES (coalesce(last_version, 0) + 1, effective, actor, payload, NULL)
      RETURNING jsonb_build_object('id',id,'version',version,'effective_at',effective_at) INTO result;
  END IF;
  RETURN result;
END $$;

CREATE FUNCTION public.platform_pricing_public_prices(at_time timestamptz)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog SET timezone = 'UTC' AS $$
  SELECT jsonb_build_object(
    'price_list', (SELECT jsonb_build_object('id',id,'version',version,'effective_at',effective_at,'tax',tax,'prices',payload)
      FROM public.platform_price_list_versions WHERE effective_at <= at_time ORDER BY effective_at DESC LIMIT 1),
    'region_map', (SELECT jsonb_build_object('id',id,'version',version,'effective_at',effective_at,'tax',tax,'countries',payload)
      FROM public.platform_region_map_versions WHERE effective_at <= at_time ORDER BY effective_at DESC LIMIT 1),
    'trial_terms', (SELECT jsonb_build_object('id',id,'version',version,'effective_at',effective_at,'tax',tax,'terms',payload)
      FROM public.platform_trial_term_versions WHERE effective_at <= at_time ORDER BY effective_at DESC LIMIT 1)
  )
$$;

-- Integer NUMERIC arithmetic, including products above JavaScript's safe integer
-- range. Minor amounts travel as strings. Fractional student counts are refused;
-- there is no monetary rounding or implicit proration in the per-period tariff.
CREATE FUNCTION public.platform_pricing_quote(country text, students numeric, period_start timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog SET timezone = 'UTC' AS $$
DECLARE catalogue jsonb; region text; price jsonb; subtotal numeric; minimum numeric;
BEGIN
  IF country IS NULL OR country !~ '^[A-Z]{2}$' OR students IS NULL
    OR students < 0 OR students > 2147483647 OR students <> trunc(students)
    OR period_start IS NULL OR NOT isfinite(period_start) THEN RAISE EXCEPTION 'Invalid pricing input'; END IF;
  catalogue := public.platform_pricing_public_prices(period_start);
  region := catalogue->'region_map'->'countries'->>country;
  price := catalogue->'price_list'->'prices'->region;
  IF region IS NULL OR price IS NULL OR catalogue->'trial_terms' = 'null'::jsonb THEN
    RAISE EXCEPTION 'Pricing unavailable';
  END IF;
  students := trunc(students);
  subtotal := (price->>'unit_minor')::numeric * students;
  minimum := (price->>'minimum_minor')::numeric;
  RETURN jsonb_build_object('country',country,'active_students',students::bigint::text,
    'region',region,'currency',price->>'currency','period',price->>'period',
    'period_starts_at',period_start,'unit_minor',price->>'unit_minor',
    'minimum_minor',minimum::text,'subtotal_minor',subtotal::text,
    'amount_minor',greatest(subtotal,minimum)::text,'minimum_applied',subtotal < minimum,
    'tax',NULL,'prepaid',price->'prepaid','all_modules',price->'all_modules',
    'setup_fee_minor',price->>'setup_fee_minor','sms_pricing',price->>'sms_pricing',
    'price_list_version_id',catalogue->'price_list'->>'id',
    'region_map_version_id',catalogue->'region_map'->>'id',
    'trial_terms_version_id',catalogue->'trial_terms'->>'id');
END $$;

CREATE FUNCTION public.platform_pricing_accept(tenant uuid, school uuid, country text, students numeric,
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
    IF stored.quote IS DISTINCT FROM expected OR stored.period_ends_at <> period_end
      OR stored.accepted_by IS DISTINCT FROM actor THEN RAISE EXCEPTION 'Accepted pricing conflict'; END IF;
    RETURN to_jsonb(stored);
  END IF;
  calculated := public.platform_pricing_quote(country, students, period_start);
  IF expected IS DISTINCT FROM calculated THEN RAISE EXCEPTION 'Pricing reconfirmation required'; END IF;
  INSERT INTO public.platform_accepted_quotes(tenant_id,school_id,period_starts_at,period_ends_at,accepted_by,quote)
    VALUES (tenant,school,period_start,period_end,actor,calculated)
    ON CONFLICT (tenant_id,school_id,period_starts_at) DO NOTHING;
  SELECT * INTO STRICT stored FROM public.platform_accepted_quotes
    WHERE tenant_id = tenant AND school_id = school AND period_starts_at = period_start;
  IF stored.quote <> calculated OR stored.period_ends_at <> period_end OR stored.accepted_by <> actor THEN
    RAISE EXCEPTION 'Accepted pricing conflict'; END IF;
  RETURN to_jsonb(stored);
END $$;

CREATE FUNCTION public.platform_pricing_accepted(tenant uuid, school uuid, period_start timestamptz)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog SET timezone = 'UTC' AS $$
  SELECT to_jsonb(q) FROM public.platform_accepted_quotes q
    WHERE q.tenant_id = tenant AND q.school_id = school AND q.period_starts_at = period_start
$$;

REVOKE ALL ON FUNCTION public.platform_pricing_valid_payload(text,jsonb),
  public.platform_pricing_immutable(), public.platform_pricing_publication_audit(),
  public.platform_pricing_publish(text,timestamptz,jsonb,text),
  public.platform_pricing_public_prices(timestamptz), public.platform_pricing_quote(text,numeric,timestamptz),
  public.platform_pricing_accept(uuid,uuid,text,numeric,timestamptz,timestamptz,jsonb,text),
  public.platform_pricing_accepted(uuid,uuid,timestamptz) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.platform_pricing_publish(text,timestamptz,jsonb,text),
  public.platform_pricing_public_prices(timestamptz), public.platform_pricing_quote(text,numeric,timestamptz),
  public.platform_pricing_accept(uuid,uuid,text,numeric,timestamptz,timestamptz,jsonb,text),
  public.platform_pricing_accepted(uuid,uuid,timestamptz) TO service_role;
COMMIT;
