-- J111: a stored price keeps its meaning. Feature prices are integers in the
-- currency's own smallest unit; a plan template and an offer name the immutable
-- published feature versions they were priced from.
-- Forward recovery: a later migration, never an edit of this one. Stop the
-- writers by revoking EXECUTE on plan_feature_draft and plan_feature_publish
-- from service_role. Versions, references and amounts are kept.

-- The ledger's minor-unit table (finance-adjustments-money.helper.ts).
CREATE FUNCTION public.plan_minor_exponent(p_currency text) RETURNS integer
LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$
  SELECT CASE
    WHEN p_currency IN ('BIF','DJF','GNF','KMF','RWF','UGX','XAF','XOF') THEN 0
    WHEN p_currency IN ('LYD','TND') THEN 3
    WHEN p_currency IN ('AOA','BWP','CDF','CVE','DZD','EGP','ERN','ETB','EUR','GBP','GHS','GMD',
      'KES','LRD','LSL','MAD','MGA','MRU','MUR','MWK','MZN','NAD','NGN','SCR','SDG','SLE','SOS',
      'SSP','STN','SZL','TZS','USD','ZAR','ZMW','ZWG') THEN 2
  END
$$;
REVOKE ALL ON FUNCTION public.plan_minor_exponent(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.plan_minor_exponent(text) TO service_role;

-- A type change rewrites the rows without firing the append-only trigger.
ALTER TABLE public.plan_feature_versions ADD COLUMN price_minor bigint;
ALTER TABLE public.plan_feature_versions ALTER COLUMN price_minor TYPE bigint
  USING round(base_price * power(10::numeric, public.plan_minor_exponent(currency)))::bigint;
ALTER TABLE public.plan_feature_versions
  DROP CONSTRAINT plan_feature_price_pair,
  DROP COLUMN base_price,
  ADD CONSTRAINT plan_feature_price_pair CHECK (
    (price_minor IS NULL AND currency IS NULL) OR
    (price_minor IS NOT NULL AND price_minor >= 0
      AND currency IS NOT NULL AND public.plan_minor_exponent(currency) IS NOT NULL));

ALTER TABLE public.plan_feature_catalog ADD COLUMN price_minor bigint CHECK (price_minor >= 0);
UPDATE public.plan_feature_catalog
  SET price_minor = round(base_price * power(10::numeric, public.plan_minor_exponent(currency)))::bigint
  WHERE base_price IS NOT NULL AND currency IS NOT NULL;
-- The two-decimal column is no longer read or written.
UPDATE public.plan_feature_catalog SET base_price = NULL;

-- An offer's own price keeps a third decimal where its currency has one.
ALTER TABLE public.commercial_offers ALTER COLUMN price_amount TYPE numeric(15,3);

DROP FUNCTION public.plan_feature_draft(uuid,text,text,text,text,text,text,text,numeric,text);
CREATE FUNCTION public.plan_feature_draft(p_actor uuid, p_intent text, p_action text, p_key text,
    p_name text, p_description text, p_kind text, p_reason text, p_price bigint, p_currency text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE prior public.plan_feature_versions; current public.plan_feature_versions;
  next_version integer; result uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('feature:' || p_key, 0));
  SELECT * INTO prior FROM public.plan_feature_versions WHERE intent_id = p_intent;
  IF FOUND THEN
    IF prior.state = 'DRAFT' AND (prior.drafted_by, prior.action, prior.feature_key, prior.reason)
         IS NOT DISTINCT FROM (p_actor, p_action, p_key, p_reason)
       AND (p_action = 'RETIRE' OR (prior.name, prior.description, prior.kind, prior.price_minor, prior.currency)
         IS NOT DISTINCT FROM (p_name, p_description, p_kind, p_price, p_currency)) THEN RETURN prior.id; END IF;
    RETURN NULL;
  END IF;
  IF NOT public.plan_operator_live(p_actor) THEN RETURN NULL; END IF;
  SELECT * INTO current FROM public.plan_feature_versions
    WHERE feature_key = p_key AND state = 'PUBLISHED' ORDER BY version DESC LIMIT 1;
  IF p_action = 'RETIRE' THEN
    IF current.action IS DISTINCT FROM 'OFFER' THEN RETURN NULL; END IF;
    p_name := current.name; p_description := current.description; p_kind := current.kind;
    p_price := current.price_minor; p_currency := current.currency;
  END IF;
  SELECT coalesce(max(version), 0) + 1 INTO next_version
    FROM public.plan_feature_versions WHERE feature_key = p_key;
  INSERT INTO public.plan_feature_versions(feature_key, version, state, action, name, description,
      kind, reason, drafted_by, intent_id, price_minor, currency)
    VALUES (p_key, next_version, 'DRAFT', p_action, p_name, p_description, p_kind, p_reason,
      p_actor, p_intent, p_price, p_currency)
    RETURNING id INTO result;
  RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.plan_feature_draft(uuid,text,text,text,text,text,text,text,bigint,text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.plan_feature_draft(uuid,text,text,text,text,text,text,text,bigint,text)
  TO service_role;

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
      OR (d.action = 'OFFER' AND (d.price_minor IS NULL OR d.currency IS NULL))
      OR EXISTS (SELECT FROM public.plan_feature_versions WHERE feature_key = d.feature_key AND version > d.version)
      OR current.version >= d.version
      OR (d.action = 'RETIRE' AND current.action IS DISTINCT FROM 'OFFER')
      OR EXISTS (SELECT FROM public.plan_feature_versions WHERE intent_id = p_intent)
    THEN RETURN NULL; END IF;
  INSERT INTO public.plan_feature_versions(feature_key, version, state, action, name, description,
      kind, reason, drafted_by, drafted_at, published_by, published_at, intent_id, price_minor, currency)
    VALUES (d.feature_key, d.version, 'PUBLISHED', d.action, d.name, d.description, d.kind,
      d.reason, d.drafted_by, d.drafted_at, p_actor, clock_timestamp(), p_intent, d.price_minor, d.currency)
    RETURNING id INTO result;
  INSERT INTO public.plan_feature_catalog(key, name, description, category, is_active, price_minor, currency)
    VALUES (d.feature_key, d.name, d.description, d.kind, d.action = 'OFFER', d.price_minor, d.currency)
    ON CONFLICT (key) DO UPDATE SET name = excluded.name, description = excluded.description,
      category = excluded.category, is_active = excluded.is_active,
      price_minor = excluded.price_minor, currency = excluded.currency;
  RETURN result;
END $$;

-- A feature an active template is priced in cannot change its currency.
CREATE FUNCTION public.plan_feature_currency_in_use() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  IF EXISTS (SELECT FROM public.plan_templates t WHERE t.status = 'active'
      AND t.feature_versions ? NEW.key AND t.currency IS DISTINCT FROM NEW.currency)
  THEN RAISE EXCEPTION 'SAAS.FEATURE.CURRENCY_IN_USE: %', NEW.key USING ERRCODE = '23514'; END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.plan_feature_currency_in_use() FROM PUBLIC, anon, authenticated, service_role;

-- The switched keys of a features or entitlements object.
CREATE FUNCTION public.plan_switched_keys(p_features jsonb) RETURNS text[]
LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$
  SELECT coalesce(array_agg(key ORDER BY key), ARRAY[]::text[])
  FROM jsonb_each(CASE WHEN jsonb_typeof(p_features) = 'object' THEN p_features ELSE '{}'::jsonb END)
  WHERE value <> 'false'::jsonb
$$;
REVOKE ALL ON FUNCTION public.plan_switched_keys(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.plan_switched_keys(jsonb) TO service_role;

DROP TRIGGER priced_plan_template ON public.plan_templates;
ALTER TABLE public.plan_templates ADD COLUMN feature_versions jsonb NOT NULL DEFAULT '{}'::jsonb;
UPDATE public.plan_templates t SET feature_versions = coalesce((
  SELECT jsonb_object_agg(v.feature_key, v.id) FROM public.plan_feature_versions v
  WHERE v.state = 'PUBLISHED' AND v.feature_key = ANY (public.plan_switched_keys(t.features))
    AND v.currency = t.currency
    AND NOT EXISTS (SELECT FROM public.plan_feature_versions n WHERE n.state = 'PUBLISHED'
      AND n.feature_key = v.feature_key AND n.version > v.version)), '{}'::jsonb);

CREATE OR REPLACE FUNCTION public.plan_require_priced_feature() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  PERFORM 1 FROM public.plan_feature_catalog WHERE key = NEW.feature_key AND is_active
    AND price_minor IS NOT NULL AND currency IS NOT NULL FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'SAAS.FEATURE.PRICE_REQUIRED: %', NEW.feature_key USING ERRCODE = '23514'; END IF;
  RETURN NEW;
END $$;

-- Every write of a template, whichever columns it names.
CREATE FUNCTION public.plan_template_meaning() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE keys text[]; item text; version_id uuid; code text; codes text[] := ARRAY[]::text[];
  refs jsonb := '{}'::jsonb; repin boolean; priced boolean;
BEGIN
  keys := public.plan_switched_keys(NEW.features);
  repin := TG_OP = 'INSERT';
  IF TG_OP = 'UPDATE' THEN repin := NEW.features IS DISTINCT FROM OLD.features; END IF;
  IF repin THEN
    FOREACH item IN ARRAY keys LOOP
      SELECT currency INTO code FROM public.plan_feature_catalog WHERE key = item AND is_active
        AND price_minor IS NOT NULL AND currency IS NOT NULL FOR SHARE;
      SELECT id INTO version_id FROM public.plan_feature_versions
        WHERE feature_key = item AND state = 'PUBLISHED' AND action = 'OFFER' ORDER BY version DESC LIMIT 1;
      IF code IS NULL OR version_id IS NULL THEN
        RAISE EXCEPTION 'SAAS.FEATURE.PRICE_REQUIRED: %', item USING ERRCODE = '23514'; END IF;
      refs := refs || jsonb_build_object(item, version_id);
      codes := codes || code;
    END LOOP;
    IF (SELECT count(DISTINCT c) FROM unnest(codes) c) > 1 THEN
      RAISE EXCEPTION 'SAAS.FEATURE.CURRENCY_MIXED' USING ERRCODE = '23514'; END IF;
    NEW.feature_versions := refs;
    IF cardinality(keys) > 0 THEN
      IF NEW.currency IS NOT NULL AND NEW.currency <> codes[1]
          AND (TG_OP = 'INSERT' OR NEW.currency IS DISTINCT FROM OLD.currency) THEN
        RAISE EXCEPTION 'SAAS.TEMPLATE.CURRENCY_FIXED' USING ERRCODE = '23514'; END IF;
      -- A new currency needs a new amount: the old one is never relabelled.
      IF TG_OP = 'UPDATE' AND OLD.currency IS NOT NULL AND OLD.currency <> codes[1]
          AND NEW.pricing IS NOT DISTINCT FROM OLD.pricing THEN
        RAISE EXCEPTION 'SAAS.TEMPLATE.CURRENCY_FIXED' USING ERRCODE = '23514'; END IF;
      NEW.currency := codes[1];
    END IF;
  ELSE
    NEW.feature_versions := OLD.feature_versions;
    IF NEW.currency IS DISTINCT FROM OLD.currency
        AND (cardinality(keys) > 0 OR NEW.pricing IS NOT DISTINCT FROM OLD.pricing) THEN
      RAISE EXCEPTION 'SAAS.TEMPLATE.CURRENCY_FIXED' USING ERRCODE = '23514'; END IF;
  END IF;
  -- A newly written price is an integer of minor units: never a decimal text.
  IF TG_OP = 'INSERT' OR NEW.pricing IS DISTINCT FROM OLD.pricing THEN
    IF EXISTS (SELECT FROM unnest(ARRAY['base_monthly_minor', 'base_annual_minor']) k
          WHERE NEW.pricing ? k AND (jsonb_typeof(NEW.pricing->k) <> 'string'
            OR NEW.pricing->>k !~ '^(0|[1-9][0-9]{0,14})$'))
        OR EXISTS (SELECT FROM unnest(ARRAY['base_monthly', 'base_annual', 'base_yearly']) k
          WHERE coalesce(NEW.pricing->>k, '0') !~ '^0+([.]0+)?$') THEN
      RAISE EXCEPTION 'SAAS.TEMPLATE.MINOR_UNITS' USING ERRCODE = '23514'; END IF;
  END IF;
  priced := coalesce(NEW.pricing->>'base_monthly_minor', '0') <> '0';
  IF priced AND public.plan_minor_exponent(NEW.currency) IS NULL THEN
    RAISE EXCEPTION 'SAAS.TEMPLATE.CURRENCY_REQUIRED' USING ERRCODE = '23514'; END IF;
  -- An active template uses its features: none may be priced elsewise today.
  IF NEW.status = 'active' AND EXISTS (SELECT FROM public.plan_feature_catalog f
      WHERE f.key = ANY (keys) AND f.currency IS DISTINCT FROM NEW.currency) THEN
    RAISE EXCEPTION 'SAAS.TEMPLATE.CURRENCY_CHANGED' USING ERRCODE = '23514'; END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.plan_template_meaning() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER plan_template_meaning BEFORE INSERT OR UPDATE ON public.plan_templates
  FOR EACH ROW EXECUTE FUNCTION public.plan_template_meaning();
CREATE TRIGGER feature_currency_in_use BEFORE UPDATE OF currency ON public.plan_feature_catalog
  FOR EACH ROW WHEN (OLD.currency IS DISTINCT FROM NEW.currency)
  EXECUTE FUNCTION public.plan_feature_currency_in_use();

ALTER TABLE public.commercial_offers ADD COLUMN feature_versions jsonb NOT NULL DEFAULT '{}'::jsonb;
DROP TRIGGER one_currency_offer ON public.commercial_offers;
CREATE OR REPLACE FUNCTION public.commercial_offer_one_currency() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE keys text[]; refs jsonb;
BEGIN
  keys := public.plan_switched_keys(NEW.entitlements);
  IF TG_OP = 'INSERT' THEN refs := '{}'::jsonb; ELSE refs := OLD.feature_versions; END IF;
  -- Pinned at the draft; a feature published since is pinned at the approval.
  IF TG_OP = 'INSERT' OR NEW.entitlements IS DISTINCT FROM OLD.entitlements
      OR (NEW.state = 'approved' AND OLD.state IS DISTINCT FROM 'approved') THEN
    SELECT coalesce(jsonb_object_agg(k, coalesce(refs->>k, latest.id::text)), '{}'::jsonb) INTO refs
    FROM unnest(keys) k
    LEFT JOIN LATERAL (SELECT v.id FROM public.plan_feature_versions v
      WHERE v.feature_key = k AND v.state = 'PUBLISHED' AND v.action = 'OFFER'
      ORDER BY v.version DESC LIMIT 1) latest ON true
    WHERE coalesce(refs->>k, latest.id::text) IS NOT NULL;
  END IF;
  NEW.feature_versions := refs;
  IF EXISTS (SELECT FROM unnest(keys) k
      LEFT JOIN public.plan_feature_versions v ON v.id = (refs->>k)::uuid
      LEFT JOIN public.plan_feature_catalog f ON f.key = k
      WHERE coalesce(v.currency, f.currency) <> NEW.currency) THEN
    RAISE EXCEPTION 'SAAS.FEATURE.CURRENCY_MIXED' USING ERRCODE = '23514'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER one_currency_offer BEFORE INSERT OR UPDATE OF state, currency, entitlements, feature_versions
  ON public.commercial_offers FOR EACH ROW EXECUTE FUNCTION public.commercial_offer_one_currency();

-- Only the newest draft of a tier and feature is published.
CREATE FUNCTION public.plan_entitlement_newest_draft() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  IF EXISTS (SELECT FROM public.plan_entitlement_drafts d, public.plan_entitlement_drafts n
      WHERE d.id = NEW.draft_id AND n.plan_tier = d.plan_tier AND n.feature_key = d.feature_key
        AND n.drafted_at > d.drafted_at) THEN
    RAISE EXCEPTION 'SAAS.ENTITLEMENT.SUPERSEDED' USING ERRCODE = '23514'; END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.plan_entitlement_newest_draft() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER newest_plan_draft BEFORE INSERT ON public.plan_entitlements
  FOR EACH ROW WHEN (NEW.draft_id IS NOT NULL) EXECUTE FUNCTION public.plan_entitlement_newest_draft();
