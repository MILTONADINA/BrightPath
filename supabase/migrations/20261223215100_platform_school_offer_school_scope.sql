-- Feature 36 FR-034: a school is billed for its own learners only.
-- The draft counted every current enrolment in the tenant, and archiving a
-- school leaves its enrolments open, so an archived sibling's learners were
-- billed to the remaining school. The count now also predicates the offered
-- school's leaf organisation (ADR-006).
-- Function only: no table, column or row changes. Offers already drafted keep
-- the count they were priced with.
-- Forward recovery: replace the function again in a new migration.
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
COMMIT;
