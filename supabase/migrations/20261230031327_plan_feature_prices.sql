-- BM-347. Forward recovery: revoke the priced draft and publication functions;
-- retain the append-only versions and already contracted terms.
ALTER TABLE public.plan_feature_versions
  ADD COLUMN base_price numeric(15,2), ADD COLUMN currency text,
  ADD CONSTRAINT plan_feature_price_pair CHECK (
    (base_price IS NULL AND currency IS NULL) OR
    (base_price IS NOT NULL AND base_price >= 0 AND base_price < 'Infinity'::numeric
      AND currency IS NOT NULL AND currency ~ '^[A-Z]{3}$'));
ALTER TABLE public.plan_feature_catalog ADD COLUMN currency text;
-- The parts a plan is priced from say their currency too. The rows that exist
-- were published as USD (portal PLAN_CATALOG_CURRENCY); a new row names its own.
ALTER TABLE public.plan_addon_catalog ADD COLUMN currency text CHECK (currency ~ '^[A-Z]{3}$');
ALTER TABLE public.plan_parameter_catalog ADD COLUMN currency text CHECK (currency ~ '^[A-Z]{3}$');
UPDATE public.plan_addon_catalog SET currency = 'USD';
UPDATE public.plan_parameter_catalog SET currency = 'USD';
ALTER TABLE public.plan_templates ADD COLUMN currency text CHECK (currency ~ '^[A-Z]{3}$');
REVOKE EXECUTE ON FUNCTION public.plan_feature_draft(uuid,text,text,text,text,text,text,text) FROM service_role;

CREATE FUNCTION public.plan_feature_draft(p_actor uuid, p_intent text, p_action text, p_key text,
    p_name text, p_description text, p_kind text, p_reason text, p_price numeric, p_currency text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE prior public.plan_feature_versions; current public.plan_feature_versions;
  next_version integer; result uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('feature:' || p_key, 0));
  SELECT * INTO prior FROM public.plan_feature_versions WHERE intent_id = p_intent;
  IF FOUND THEN
    IF prior.state = 'DRAFT' AND (prior.drafted_by, prior.action, prior.feature_key, prior.reason)
         IS NOT DISTINCT FROM (p_actor, p_action, p_key, p_reason)
       AND (p_action = 'RETIRE' OR (prior.name, prior.description, prior.kind, prior.base_price, prior.currency)
         IS NOT DISTINCT FROM (p_name, p_description, p_kind, p_price, p_currency)) THEN RETURN prior.id; END IF;
    RETURN NULL;
  END IF;
  IF NOT public.plan_operator_live(p_actor) THEN RETURN NULL; END IF;
  SELECT * INTO current FROM public.plan_feature_versions
    WHERE feature_key = p_key AND state = 'PUBLISHED' ORDER BY version DESC LIMIT 1;
  IF p_action = 'RETIRE' THEN
    IF current.action IS DISTINCT FROM 'OFFER' THEN RETURN NULL; END IF;
    p_name := current.name; p_description := current.description; p_kind := current.kind;
    p_price := current.base_price; p_currency := current.currency;
  END IF;
  SELECT coalesce(max(version), 0) + 1 INTO next_version
    FROM public.plan_feature_versions WHERE feature_key = p_key;
  INSERT INTO public.plan_feature_versions(feature_key, version, state, action, name, description,
      kind, reason, drafted_by, intent_id, base_price, currency)
    VALUES (p_key, next_version, 'DRAFT', p_action, p_name, p_description, p_kind, p_reason,
      p_actor, p_intent, p_price, p_currency)
    RETURNING id INTO result;
  RETURN result;
END $$;

CREATE OR REPLACE FUNCTION public.plan_feature_publish(p_actor uuid, p_intent text, p_draft uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE d public.plan_feature_versions; current public.plan_feature_versions; result uuid;
BEGIN
  SELECT * INTO d FROM public.plan_feature_versions WHERE id = p_draft AND state = 'DRAFT';
  IF NOT FOUND OR d.drafted_by = p_actor THEN RETURN NULL; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('feature:' || d.feature_key, 0));
  SELECT id INTO result FROM public.plan_feature_versions WHERE state = 'PUBLISHED'
    AND feature_key = d.feature_key AND version = d.version
    AND published_by = p_actor AND intent_id = p_intent;
  IF FOUND THEN RETURN result; END IF;
  SELECT * INTO current FROM public.plan_feature_versions
    WHERE feature_key = d.feature_key AND state = 'PUBLISHED' ORDER BY version DESC LIMIT 1;
  IF NOT public.plan_operator_live(p_actor)
      OR (d.action = 'OFFER' AND (d.base_price IS NULL OR d.currency IS NULL))
      OR EXISTS (SELECT FROM public.plan_feature_versions WHERE feature_key = d.feature_key AND version > d.version)
      OR current.version >= d.version
      OR (d.action = 'RETIRE' AND current.action IS DISTINCT FROM 'OFFER')
      OR EXISTS (SELECT FROM public.plan_feature_versions WHERE intent_id = p_intent)
    THEN RETURN NULL; END IF;
  INSERT INTO public.plan_feature_versions(feature_key, version, state, action, name, description,
      kind, reason, drafted_by, drafted_at, published_by, published_at, intent_id, base_price, currency)
    VALUES (d.feature_key, d.version, 'PUBLISHED', d.action, d.name, d.description, d.kind,
      d.reason, d.drafted_by, d.drafted_at, p_actor, clock_timestamp(), p_intent, d.base_price, d.currency)
    RETURNING id INTO result;
  INSERT INTO public.plan_feature_catalog(key, name, description, category, is_active, base_price, currency)
    VALUES (d.feature_key, d.name, d.description, d.kind, d.action = 'OFFER', d.base_price, d.currency)
    ON CONFLICT (key) DO UPDATE SET name = excluded.name, description = excluded.description,
      category = excluded.category, is_active = excluded.is_active,
      base_price = excluded.base_price, currency = excluded.currency;
  RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.plan_feature_draft(uuid,text,text,text,text,text,text,text,numeric,text),
  public.plan_feature_publish(uuid,text,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.plan_feature_draft(uuid,text,text,text,text,text,text,text,numeric,text),
  public.plan_feature_publish(uuid,text,uuid) TO service_role;
-- Serialize with retirement even for direct calls to the existing definer functions.
CREATE FUNCTION public.plan_require_priced_feature() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE selected text[]; item text;
BEGIN
  IF TG_TABLE_NAME = 'plan_templates' THEN
    SELECT array_agg(key ORDER BY key) INTO selected FROM jsonb_each(NEW.features)
      WHERE value <> 'false'::jsonb;
    -- One template, one currency: the column is derived, never sent.
    IF (SELECT count(DISTINCT currency) FROM public.plan_feature_catalog WHERE key = ANY (selected)) > 1
      THEN RAISE EXCEPTION 'SAAS.FEATURE.CURRENCY_MIXED' USING ERRCODE = '23514'; END IF;
    NEW.currency := (SELECT min(currency) FROM public.plan_feature_catalog WHERE key = ANY (selected));
  ELSE
    selected := ARRAY[NEW.feature_key];
  END IF;
  FOREACH item IN ARRAY coalesce(selected, ARRAY[]::text[]) LOOP
    PERFORM 1 FROM public.plan_feature_catalog WHERE key = item AND is_active
      AND base_price IS NOT NULL AND currency IS NOT NULL FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'SAAS.FEATURE.PRICE_REQUIRED: %', item USING ERRCODE = '23514'; END IF;
  END LOOP;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.plan_require_priced_feature() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER priced_plan_draft BEFORE INSERT ON public.plan_entitlement_drafts
  FOR EACH ROW EXECUTE FUNCTION public.plan_require_priced_feature();
CREATE TRIGGER priced_plan_publication BEFORE INSERT ON public.plan_entitlements
  FOR EACH ROW WHEN (NEW.draft_id IS NOT NULL) EXECUTE FUNCTION public.plan_require_priced_feature();
CREATE TRIGGER priced_plan_template BEFORE INSERT OR UPDATE OF features, status ON public.plan_templates
  FOR EACH ROW EXECUTE FUNCTION public.plan_require_priced_feature();

-- One offer, one currency: a feature priced in another currency is refused at
-- the draft and at the approval, whoever writes the row.
CREATE FUNCTION public.commercial_offer_one_currency() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  IF jsonb_typeof(NEW.entitlements) = 'object' AND EXISTS (
    SELECT FROM jsonb_each(NEW.entitlements) e
    JOIN public.plan_feature_catalog f ON f.key = e.key
    WHERE e.value <> 'false'::jsonb AND f.currency IS NOT NULL AND f.currency <> NEW.currency)
  THEN RAISE EXCEPTION 'SAAS.FEATURE.CURRENCY_MIXED' USING ERRCODE = '23514'; END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.commercial_offer_one_currency() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER one_currency_offer BEFORE INSERT OR UPDATE OF state, currency, entitlements ON public.commercial_offers
  FOR EACH ROW EXECUTE FUNCTION public.commercial_offer_one_currency();
