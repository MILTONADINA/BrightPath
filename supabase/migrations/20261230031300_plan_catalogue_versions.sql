-- Scope classes:
--   plan_catalogue_versions CONTROL_PLANE owner: platform plan catalogue
--   plan_catalogue_version_lines CONTROL_PLANE owner: platform plan catalogue
-- J112 J113 J114: one row per state of a version of a plan parameter, add-on or
-- pricing rule (DRAFT, then PUBLISHED by another operator). The three catalogue
-- tables stay the current projection the plan builder reads; after this
-- migration only a publication writes them.
-- Forward recovery: a later migration, never an edit of this one. Stop the
-- writers by revoking EXECUTE on plan_catalogue_draft and plan_catalogue_publish
-- from service_role. Versions and catalogue rows are kept.
CREATE TABLE public.plan_catalogue_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('PARAMETER', 'ADDON', 'PRICING_RULE')),
  item_key text NOT NULL CHECK (item_key ~ '^[a-z][a-z0-9_]{0,63}$'),
  version integer NOT NULL CHECK (version > 0),
  state text NOT NULL CHECK (state IN ('DRAFT', 'PUBLISHED')),
  action text NOT NULL CHECK (action IN ('OFFER', 'RETIRE')),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 100),
  description text CHECK (length(description) <= 500),
  unit text CHECK (length(btrim(unit)) BETWEEN 1 AND 32),
  price numeric(15,2) CHECK (price >= 0 AND price < 'Infinity'::numeric),
  currency text CHECK (currency ~ '^[A-Z]{3}$'),
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 500),
  drafted_by uuid NOT NULL,
  drafted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  published_by uuid,
  published_at timestamptz,
  intent_id varchar(128) NOT NULL UNIQUE,
  request_digest text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  UNIQUE (kind, item_key, version, state),
  CONSTRAINT plan_catalogue_publication_complete CHECK (
    num_nonnulls(published_by, published_at) = CASE state WHEN 'PUBLISHED' THEN 2 ELSE 0 END),
  CONSTRAINT plan_catalogue_second_operator CHECK (published_by <> drafted_by),
  CONSTRAINT plan_catalogue_kind_shape CHECK (
    CASE kind
      WHEN 'ADDON' THEN price IS NOT NULL AND currency IS NOT NULL AND unit IS NULL
      WHEN 'PARAMETER' THEN price IS NULL AND currency IS NOT NULL AND unit IS NOT NULL
      ELSE price IS NULL AND currency IS NULL AND unit IS NULL
        AND item_key IN ('institution_multiplier', 'multi_school', 'annual_prepay')
    END)
);
-- The priced ranges of a parameter and the factors of a rule, typed.
CREATE TABLE public.plan_catalogue_version_lines (
  version_id uuid NOT NULL REFERENCES public.plan_catalogue_versions(id),
  position integer NOT NULL CHECK (position BETWEEN 1 AND 50),
  label text CHECK (label ~ '^[a-z][a-z0-9_]{0,63}$'),
  min_units integer CHECK (min_units >= 0),
  max_units integer CHECK (max_units >= min_units),
  amount numeric(15,2) CHECK (amount >= 0 AND amount < 'Infinity'::numeric),
  rate numeric(9,4) CHECK (rate >= 0),
  PRIMARY KEY (version_id, position)
);

ALTER TABLE public.plan_catalogue_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plan_catalogue_versions FORCE ROW LEVEL SECURITY;
CREATE POLICY plan_catalogue_versions_deny_direct ON public.plan_catalogue_versions
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.plan_catalogue_versions FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.plan_catalogue_versions TO service_role;
CREATE TRIGGER plan_catalogue_versions_fixed BEFORE UPDATE OR DELETE OR TRUNCATE ON public.plan_catalogue_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.platform_pricing_immutable();
ALTER TABLE public.plan_catalogue_version_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plan_catalogue_version_lines FORCE ROW LEVEL SECURITY;
CREATE POLICY plan_catalogue_version_lines_deny_direct ON public.plan_catalogue_version_lines
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.plan_catalogue_version_lines FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.plan_catalogue_version_lines TO service_role;
CREATE TRIGGER plan_catalogue_version_lines_fixed BEFORE UPDATE OR DELETE OR TRUNCATE ON public.plan_catalogue_version_lines
  FOR EACH STATEMENT EXECUTE FUNCTION public.platform_pricing_immutable();

-- Nothing published the rows that may already exist, so none stays offered.
UPDATE public.plan_parameter_catalog SET is_active = false WHERE is_active;
UPDATE public.plan_addon_catalog SET is_active = false WHERE is_active;
UPDATE public.plan_pricing_rules SET is_active = false WHERE is_active;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.plan_parameter_catalog,
  public.plan_addon_catalog, public.plan_pricing_rules
  FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.plan_catalogue_draft(p_actor uuid, p_intent text, p_digest text,
    p_action text, p_kind text, p_key text, p_name text, p_description text, p_unit text,
    p_price numeric, p_currency text, p_reason text, p_lines jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE prior public.plan_catalogue_versions; current public.plan_catalogue_versions;
  next_version integer; result uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('plan-catalogue:' || p_kind || ':' || p_key, 0));
  SELECT * INTO prior FROM public.plan_catalogue_versions WHERE intent_id = p_intent;
  IF FOUND THEN
    IF prior.state = 'DRAFT' AND prior.drafted_by = p_actor AND prior.request_digest = p_digest
      THEN RETURN prior.id; END IF;
    RETURN NULL;
  END IF;
  IF NOT public.plan_operator_live(p_actor) THEN RETURN NULL; END IF;
  SELECT * INTO current FROM public.plan_catalogue_versions
    WHERE kind = p_kind AND item_key = p_key AND state = 'PUBLISHED'
    ORDER BY version DESC LIMIT 1;
  IF p_action = 'RETIRE' THEN
    IF current.action IS DISTINCT FROM 'OFFER' THEN RETURN NULL; END IF;
    p_name := current.name; p_description := current.description; p_unit := current.unit;
    p_price := current.price; p_currency := current.currency;
  END IF;
  SELECT coalesce(max(version), 0) + 1 INTO next_version
    FROM public.plan_catalogue_versions WHERE kind = p_kind AND item_key = p_key;
  INSERT INTO public.plan_catalogue_versions(kind, item_key, version, state, action, name,
      description, unit, price, currency, reason, drafted_by, intent_id, request_digest)
    VALUES (p_kind, p_key, next_version, 'DRAFT', p_action, p_name, p_description, p_unit,
      p_price, p_currency, p_reason, p_actor, p_intent, p_digest)
    RETURNING id INTO result;
  INSERT INTO public.plan_catalogue_version_lines(version_id, position, label, min_units,
      max_units, amount, rate)
    SELECT result, l.position, l.label, l.min_units, l.max_units, l.amount, l.rate
    FROM (
      SELECT row_number() OVER ()::integer AS position, x.* FROM jsonb_to_recordset(
        CASE WHEN p_action = 'OFFER' THEN coalesce(p_lines, '[]'::jsonb) ELSE '[]'::jsonb END)
        AS x(label text, min_units integer, max_units integer, amount numeric, rate numeric)
    ) l;
  IF p_action = 'RETIRE' THEN
    INSERT INTO public.plan_catalogue_version_lines
      SELECT result, position, label, min_units, max_units, amount, rate
      FROM public.plan_catalogue_version_lines WHERE version_id = current.id;
  END IF;
  -- A published shape the plan builder cannot price is never drafted.
  IF (p_kind = 'ADDON') = EXISTS (SELECT FROM public.plan_catalogue_version_lines WHERE version_id = result)
     OR EXISTS (SELECT FROM public.plan_catalogue_version_lines WHERE version_id = result AND NOT
       CASE
         WHEN p_kind = 'PARAMETER' THEN label IS NULL AND rate IS NULL
           AND num_nonnulls(min_units, max_units, amount) = 3
         WHEN p_key = 'institution_multiplier' THEN label IS NOT NULL AND rate IS NOT NULL
           AND num_nonnulls(min_units, max_units, amount) = 0
         WHEN p_key = 'multi_school' THEN label IS NULL AND amount IS NULL
           AND num_nonnulls(min_units, max_units, rate) = 3 AND rate <= 100
         ELSE num_nonnulls(label, min_units, max_units, amount) = 0
           AND rate IS NOT NULL AND rate <= 100 AND position = 1
       END)
     OR EXISTS (SELECT FROM public.plan_catalogue_version_lines a
       JOIN public.plan_catalogue_version_lines b
         ON a.version_id = b.version_id AND a.position < b.position
       WHERE a.version_id = result AND (a.label = b.label
         OR (a.min_units <= b.max_units AND b.min_units <= a.max_units)))
  THEN RAISE EXCEPTION 'SAAS.CATALOGUE.SHAPE' USING ERRCODE = '23514'; END IF;
  RETURN result;
END $$;

CREATE FUNCTION public.plan_catalogue_publish(p_actor uuid, p_intent text, p_draft uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE d public.plan_catalogue_versions; result uuid; config jsonb;
BEGIN
  SELECT * INTO d FROM public.plan_catalogue_versions WHERE id = p_draft AND state = 'DRAFT';
  IF NOT FOUND OR d.drafted_by = p_actor THEN RETURN NULL; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('plan-catalogue:' || d.kind || ':' || d.item_key, 0));
  SELECT id INTO result FROM public.plan_catalogue_versions WHERE state = 'PUBLISHED'
    AND kind = d.kind AND item_key = d.item_key AND version = d.version
    AND published_by = p_actor AND intent_id = p_intent;
  IF FOUND THEN RETURN result; END IF;
  -- Only the newest version of the record, never one published already.
  IF NOT public.plan_operator_live(p_actor)
      OR EXISTS (SELECT FROM public.plan_catalogue_versions v WHERE v.kind = d.kind
        AND v.item_key = d.item_key
        AND (v.version > d.version OR (v.version = d.version AND v.state = 'PUBLISHED')))
      OR EXISTS (SELECT FROM public.plan_catalogue_versions WHERE intent_id = p_intent)
    THEN RETURN NULL; END IF;
  INSERT INTO public.plan_catalogue_versions(kind, item_key, version, state, action, name,
      description, unit, price, currency, reason, drafted_by, drafted_at, published_by,
      published_at, intent_id, request_digest)
    VALUES (d.kind, d.item_key, d.version, 'PUBLISHED', d.action, d.name, d.description, d.unit,
      d.price, d.currency, d.reason, d.drafted_by, d.drafted_at, p_actor, clock_timestamp(),
      p_intent, d.request_digest)
    RETURNING id INTO result;
  INSERT INTO public.plan_catalogue_version_lines
    SELECT result, position, label, min_units, max_units, amount, rate
    FROM public.plan_catalogue_version_lines WHERE version_id = d.id;

  IF d.kind = 'ADDON' THEN
    INSERT INTO public.plan_addon_catalog(key, name, description, price, currency, is_active)
      VALUES (d.item_key, d.name, d.description, d.price, d.currency, d.action = 'OFFER')
      ON CONFLICT (key) DO UPDATE SET name = excluded.name, description = excluded.description,
        price = excluded.price, currency = excluded.currency, is_active = excluded.is_active;
  ELSIF d.kind = 'PARAMETER' THEN
    SELECT jsonb_agg(jsonb_build_object('min', min_units, 'max', max_units,
        'price_per_unit', amount::text) ORDER BY position) INTO config
      FROM public.plan_catalogue_version_lines WHERE version_id = d.id;
    INSERT INTO public.plan_parameter_catalog(key, name, unit, pricing_tiers, currency, is_active)
      VALUES (d.item_key, d.name, d.unit, config, d.currency, d.action = 'OFFER')
      ON CONFLICT (key) DO UPDATE SET name = excluded.name, unit = excluded.unit,
        pricing_tiers = excluded.pricing_tiers, currency = excluded.currency,
        is_active = excluded.is_active;
  ELSE
    SELECT CASE d.item_key
      WHEN 'institution_multiplier' THEN jsonb_object_agg(coalesce(label, ''), rate)
      WHEN 'multi_school' THEN jsonb_build_object('tiers', jsonb_agg(jsonb_build_object(
        'min_schools', min_units, 'max_schools', max_units, 'discount_pct', rate) ORDER BY position))
      ELSE jsonb_build_object('discount_pct', max(rate))
    END INTO config
      FROM public.plan_catalogue_version_lines WHERE version_id = d.id;
    UPDATE public.plan_pricing_rules SET is_active = false
      WHERE rule_type = d.item_key AND is_active;
    IF d.action = 'OFFER' THEN
      INSERT INTO public.plan_pricing_rules(rule_type, config, is_active)
        VALUES (d.item_key, config, true);
    END IF;
  END IF;
  RETURN result;
END $$;
REVOKE ALL ON FUNCTION
  public.plan_catalogue_draft(uuid,text,text,text,text,text,text,text,text,numeric,text,text,jsonb),
  public.plan_catalogue_publish(uuid,text,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
  public.plan_catalogue_draft(uuid,text,text,text,text,text,text,text,text,numeric,text,text,jsonb),
  public.plan_catalogue_publish(uuid,text,uuid) TO service_role;
