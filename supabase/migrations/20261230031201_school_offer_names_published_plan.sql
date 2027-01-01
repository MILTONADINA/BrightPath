-- Feature 36 J135 (PROVISIONAL): a school offer names a published plan, picked
-- from the plan list, in place of the made-up code 'price-list-vN'. An offer
-- drafted earlier names no plan and can no longer be approved or activated.
-- Functions only: no table, column or row changes.
-- Forward recovery: replace the two functions again in a new migration.
BEGIN;

CREATE OR REPLACE FUNCTION public.platform_school_offer_draft(p_school uuid, p_actor uuid, p_intent text, p_request jsonb)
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
  IF NOT EXISTS (SELECT 1 FROM public.plan_catalog c JOIN public.plan_definitions d ON d.tier = c.name
      WHERE c.name = p_request->>'plan_code' AND c.is_active IS DISTINCT FROM false AND d.status = 'active') THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'no_published_plan');
  END IF;
  key := 'price-list-' || replace(p_school::text, '-', '');
  SELECT coalesce(max(version), 0) + 1 INTO next_version FROM public.commercial_offers WHERE offer_key = key;
  INSERT INTO public.commercial_offers(offer_key, version, plan_code, tenant_id, country_code, currency,
      price_amount, billing_period, tax_code, tax_rate, entitlements, terms_ref, state, authored_by,
      valid_from, valid_to, entitlement_ends_at, intent_id, request_digest)
    VALUES (key, next_version, p_request->>'plan_code', scope.tenant_id,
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
  -- (the append-only link) and stated (its stored request).
  region := prices->'region_map'->'countries'->>offer.country_code;
  IF offer.offer_key IS DISTINCT FROM 'price-list-' || replace(link.school_id::text, '-', '')
    OR offer.plan_code IS DISTINCT FROM link.request->>'plan_code'
    OR offer.currency IS DISTINCT FROM link.currency
    OR offer.price_amount IS DISTINCT FROM (link.amount_minor / 100)::numeric(14,2)
    OR offer.billing_period IS DISTINCT FROM prices->'price_list'->'prices'->region->>'period'
    OR offer.cohort IS NOT NULL
    OR offer.trial_days IS NOT NULL
    OR offer.trial_conversion IS NOT NULL
    OR offer.tax_code IS DISTINCT FROM link.request->>'tax_code'
    OR offer.tax_rate IS DISTINCT FROM (link.request->>'tax_rate')::numeric(6,4)
    OR offer.entitlements IS DISTINCT FROM link.request->'entitlements'
    OR offer.terms_ref IS DISTINCT FROM link.request->>'terms_ref'
    OR offer.valid_from IS DISTINCT FROM (link.request->>'valid_from')::timestamptz
    OR offer.valid_to IS DISTINCT FROM (link.request->>'valid_to')::timestamptz
    OR offer.entitlement_ends_at IS DISTINCT FROM (link.request->>'entitlement_ends_at')::timestamptz THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'offer_altered');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.plan_catalog c JOIN public.plan_definitions d ON d.tier = c.name
      WHERE c.name = offer.plan_code AND c.is_active IS DISTINCT FROM false AND d.status = 'active') THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'no_published_plan');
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
COMMIT;
