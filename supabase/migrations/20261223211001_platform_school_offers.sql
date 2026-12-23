-- Feature 36 FR-034: an offer for a school, priced only from the approved
-- versions in force, drafted by one operator and approved by another. It is
-- written to commercial_offers, which activation already reads.
-- platform_school_offers, platform_school_offer_approvals: tenant scoped
-- retained commercial history; browser roles have no access.
-- commercial_offers.billing_period gains 'term' (the price list's period); the
-- allowed list is only extended, existing rows stay valid.
-- Forward recovery: retain drafts and approvals; supersede an offer by drafting
-- the next version of its offer key.
BEGIN;

ALTER TABLE public.commercial_offers DROP CONSTRAINT commercial_offers_billing_period_check;
ALTER TABLE public.commercial_offers ADD CONSTRAINT commercial_offers_billing_period_check
  CHECK (billing_period IN ('agreement', 'month', 'year', 'term'));

CREATE TABLE public.platform_school_offers (
  offer_id uuid PRIMARY KEY REFERENCES public.commercial_offers(id) ON DELETE RESTRICT,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  price_list_version_id uuid NOT NULL,
  region_map_version_id uuid NOT NULL,
  trial_terms_version_id uuid NOT NULL,
  active_students bigint NOT NULL CHECK (active_students >= 0),
  amount_minor numeric NOT NULL CHECK (amount_minor > 0),
  currency varchar(3) NOT NULL,
  request jsonb NOT NULL,
  drafted_by uuid NOT NULL,
  intent_id varchar(128) NOT NULL UNIQUE,
  drafted_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX idx_platform_school_offers_scope ON public.platform_school_offers (tenant_id, school_id);
CREATE TABLE public.platform_school_offer_approvals (
  offer_id uuid PRIMARY KEY REFERENCES public.platform_school_offers(offer_id) ON DELETE RESTRICT,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  approved_by uuid NOT NULL,
  intent_id varchar(128) NOT NULL UNIQUE,
  approved_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX idx_platform_school_offer_approvals_tenant ON public.platform_school_offer_approvals (tenant_id);

ALTER TABLE public.platform_school_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_school_offer_approvals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.platform_school_offers, public.platform_school_offer_approvals
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.platform_school_offers, public.platform_school_offer_approvals TO service_role;
CREATE POLICY pricing_backend_only ON public.platform_school_offers
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY pricing_backend_only ON public.platform_school_offer_approvals
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE TRIGGER pricing_no_rewrite BEFORE UPDATE OR DELETE ON public.platform_school_offers
  FOR EACH ROW EXECUTE FUNCTION public.platform_pricing_immutable();
CREATE TRIGGER pricing_no_rewrite BEFORE UPDATE OR DELETE ON public.platform_school_offer_approvals
  FOR EACH ROW EXECUTE FUNCTION public.platform_pricing_immutable();
CREATE TRIGGER pricing_no_truncate BEFORE TRUNCATE ON public.platform_school_offers
  FOR EACH STATEMENT EXECUTE FUNCTION public.platform_pricing_immutable();
CREATE TRIGGER pricing_no_truncate BEFORE TRUNCATE ON public.platform_school_offer_approvals
  FOR EACH STATEMENT EXECUTE FUNCTION public.platform_pricing_immutable();

CREATE FUNCTION public.platform_school_offer_view(p_offer uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog SET timezone = 'UTC' AS $$
  SELECT jsonb_build_object('offer_id',o.id,'offer_key',o.offer_key,'version',o.version,'state',o.state,
    'tenant_id',l.tenant_id,'school_id',l.school_id,'country_code',o.country_code,'currency',o.currency,
    'price_amount',o.price_amount::text,'amount_minor',l.amount_minor::text,'billing_period',o.billing_period,
    'active_students',l.active_students::text,'price_list_version_id',l.price_list_version_id,
    'region_map_version_id',l.region_map_version_id,'trial_terms_version_id',l.trial_terms_version_id)
  FROM public.platform_school_offers l JOIN public.commercial_offers o ON o.id = l.offer_id
  WHERE l.offer_id = p_offer
$$;

CREATE FUNCTION public.platform_school_offer_draft(p_school uuid, p_actor uuid, p_intent text, p_request jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog SET timezone = 'UTC' AS $$
DECLARE prior public.platform_school_offers; scope record; tenant record; prices jsonb; price jsonb;
  region text; students bigint; amount numeric; key text; next_version integer; created uuid;
  starts timestamptz; ends timestamptz; entitlement_end timestamptz;
BEGIN
  PERFORM pg_advisory_xact_lock(223211, 2);
  SELECT * INTO prior FROM public.platform_school_offers WHERE intent_id = p_intent;
  IF FOUND THEN
    IF prior.school_id <> p_school OR prior.drafted_by <> p_actor OR prior.request IS DISTINCT FROM p_request THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'intent_conflict');
    END IF;
    RETURN jsonb_build_object('ok', true, 'document', public.platform_school_offer_view(prior.offer_id));
  END IF;
  SELECT s.tenant_id INTO scope FROM public.schools s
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
    WHERE e.tenant_id = scope.tenant_id AND e.status = 'enrolled'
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
      request, drafted_by, intent_id)
    VALUES (created, scope.tenant_id, p_school, (prices->'price_list'->>'id')::uuid,
      (prices->'region_map'->>'id')::uuid, (prices->'trial_terms'->>'id')::uuid, students, amount,
      price->>'currency', p_request, p_actor, p_intent);
  INSERT INTO public.audit_logs(tenant_id, user_id, action, resource_type, resource_id, changes, status)
    VALUES (scope.tenant_id, p_actor, 'PLATFORM_SCHOOL_OFFER_DRAFT', 'commercial_offers', created,
      jsonb_build_object('school_id', p_school, 'price_list_version_id', prices->'price_list'->>'id'), 'success');
  RETURN jsonb_build_object('ok', true, 'document', public.platform_school_offer_view(created));
END $$;

CREATE FUNCTION public.platform_school_offer_approve(p_offer uuid, p_actor uuid, p_intent text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog SET timezone = 'UTC' AS $$
DECLARE prior public.platform_school_offer_approvals; link public.platform_school_offers;
  offer public.commercial_offers; prices jsonb;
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
  IF offer.valid_to <= now() OR offer.entitlement_ends_at <= now() THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_window');
  END IF;
  UPDATE public.commercial_offers SET state = 'approved', approved_by = p_actor, approved_at = now()
    WHERE id = p_offer AND tenant_id = link.tenant_id AND state = 'draft';
  INSERT INTO public.platform_school_offer_approvals(offer_id, tenant_id, approved_by, intent_id)
    VALUES (p_offer, link.tenant_id, p_actor, p_intent);
  INSERT INTO public.audit_logs(tenant_id, user_id, action, resource_type, resource_id, changes, status)
    VALUES (link.tenant_id, p_actor, 'PLATFORM_SCHOOL_OFFER_APPROVE', 'commercial_offers', p_offer,
      jsonb_build_object('school_id', link.school_id, 'drafted_by', link.drafted_by), 'success');
  RETURN jsonb_build_object('ok', true, 'document', public.platform_school_offer_view(p_offer));
END $$;

REVOKE ALL ON FUNCTION public.platform_school_offer_view(uuid),
  public.platform_school_offer_draft(uuid,uuid,text,jsonb),
  public.platform_school_offer_approve(uuid,uuid,text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.platform_school_offer_draft(uuid,uuid,text,jsonb),
  public.platform_school_offer_approve(uuid,uuid,text) TO service_role;
COMMIT;
