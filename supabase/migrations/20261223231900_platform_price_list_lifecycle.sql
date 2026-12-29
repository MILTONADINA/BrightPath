-- Feature 36 FR-031..FR-033: two-operator draft and approve for platform pricing.
-- platform_price_drafts, platform_price_approvals: closed class
-- PLATFORM_CATALOGUE, global server-selected scope, never caller tenant scope.
-- A version is APPROVED only when it has an approval fact; versions published
-- without one (the practice seed) stay unapproved and billing never reads them.
-- Browser roles have no access; the backend role changes these only through the
-- functions below. No price, currency or term is seeded here.
-- Forward recovery: publish a new future-effective version through the same
-- lifecycle; never rewrite or erase a draft or an approval.
BEGIN;

--   platform_price_drafts  PLATFORM_CATALOGUE  owner: platform operators (feature 36); declared by scripts/migration-review-declarations.json
CREATE TABLE public.platform_price_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('price_list','region_map','trial_terms')),
  effective_at timestamptz NOT NULL CHECK (isfinite(effective_at)),
  payload jsonb NOT NULL,
  drafted_by uuid NOT NULL,
  intent_id varchar(128) NOT NULL UNIQUE,
  drafted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (id, drafted_by),
  CONSTRAINT platform_price_drafts_payload CHECK (public.platform_pricing_valid_payload(kind, payload))
);
--   platform_price_approvals  PLATFORM_CATALOGUE  owner: platform operators (feature 36); declared by scripts/migration-review-declarations.json
CREATE TABLE public.platform_price_approvals (
  draft_id uuid PRIMARY KEY,
  drafted_by uuid NOT NULL,
  approved_by uuid NOT NULL,
  intent_id varchar(128) NOT NULL UNIQUE,
  kind text NOT NULL,
  version_id uuid NOT NULL,
  approved_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (kind, version_id),
  FOREIGN KEY (draft_id, drafted_by) REFERENCES public.platform_price_drafts(id, drafted_by),
  CONSTRAINT platform_price_approvals_second_person CHECK (approved_by <> drafted_by)
);

ALTER TABLE public.platform_price_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_price_approvals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.platform_price_drafts, public.platform_price_approvals
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.platform_price_drafts, public.platform_price_approvals TO service_role;
CREATE POLICY pricing_backend_only ON public.platform_price_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY pricing_backend_only ON public.platform_price_approvals
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE TRIGGER pricing_no_rewrite BEFORE UPDATE OR DELETE ON public.platform_price_drafts
  FOR EACH ROW EXECUTE FUNCTION public.platform_pricing_immutable();
CREATE TRIGGER pricing_no_rewrite BEFORE UPDATE OR DELETE ON public.platform_price_approvals
  FOR EACH ROW EXECUTE FUNCTION public.platform_pricing_immutable();
CREATE TRIGGER pricing_no_truncate BEFORE TRUNCATE ON public.platform_price_drafts
  FOR EACH STATEMENT EXECUTE FUNCTION public.platform_pricing_immutable();
CREATE TRIGGER pricing_no_truncate BEFORE TRUNCATE ON public.platform_price_approvals
  FOR EACH STATEMENT EXECUTE FUNCTION public.platform_pricing_immutable();

-- Every version of one kind, drafts included, as one JSON row each. A published
-- version with no approval fact is listed as unapproved.
CREATE FUNCTION public.platform_price_version_rows(p_kind text)
RETURNS TABLE (row_id uuid, document jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog SET timezone = 'UTC' AS $$
  SELECT d.id, jsonb_build_object('id',d.id,'kind',d.kind,
      'state',CASE WHEN a.draft_id IS NULL THEN 'draft' ELSE 'approved' END,
      'effective_at',d.effective_at,'payload',d.payload,'drafted_by',d.drafted_by,
      'drafted_at',d.drafted_at,'approved_by',a.approved_by,'approved_at',a.approved_at,
      'version_id',a.version_id)
    FROM public.platform_price_drafts d
    LEFT JOIN public.platform_price_approvals a ON a.draft_id = d.id
    WHERE d.kind = p_kind
  UNION ALL
  SELECT v.id, jsonb_build_object('id',v.id,'kind',p_kind,'state','unapproved',
      'effective_at',v.effective_at,'payload',v.payload,'drafted_by',NULL,
      'drafted_at',v.published_at,'approved_by',NULL,'approved_at',NULL,'version_id',v.id)
    FROM (
      SELECT id, effective_at, published_at, payload FROM public.platform_price_list_versions WHERE p_kind = 'price_list'
      UNION ALL SELECT id, effective_at, published_at, payload FROM public.platform_region_map_versions WHERE p_kind = 'region_map'
      UNION ALL SELECT id, effective_at, published_at, payload FROM public.platform_trial_term_versions WHERE p_kind = 'trial_terms'
    ) v
    WHERE NOT EXISTS (SELECT 1 FROM public.platform_price_approvals a WHERE a.kind = p_kind AND a.version_id = v.id)
$$;

CREATE FUNCTION public.platform_price_versions(p_kind text, p_cursor uuid, p_limit integer)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog SET timezone = 'UTC' AS $$
  WITH page AS (
    SELECT row_id, document, row_number() OVER (ORDER BY row_id) AS n
      FROM public.platform_price_version_rows(p_kind)
      WHERE p_cursor IS NULL OR row_id > p_cursor
      ORDER BY row_id
      LIMIT least(greatest(coalesce(p_limit, 25), 1), 100) + 1
  ), bound AS (SELECT least(greatest(coalesce(p_limit, 25), 1), 100) AS size)
  SELECT jsonb_build_object(
    'items', coalesce((SELECT jsonb_agg(document ORDER BY row_id) FROM page, bound WHERE n <= size), '[]'::jsonb),
    'next_cursor', (SELECT row_id FROM page, bound WHERE n = size AND EXISTS (SELECT 1 FROM page p2 WHERE p2.n > size))
  )
$$;

-- FR-033: the approved versions in force at the transaction time. A draft, an
-- unapproved publication and a version not yet effective never count.
CREATE FUNCTION public.platform_price_in_force()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog SET timezone = 'UTC' AS $$
  SELECT jsonb_build_object(
    'price_list', (SELECT jsonb_build_object('id',v.id,'version',v.version,'effective_at',v.effective_at,'tax',v.tax,'prices',v.payload)
      FROM public.platform_price_list_versions v JOIN public.platform_price_approvals a ON a.kind = 'price_list' AND a.version_id = v.id
      WHERE v.effective_at <= now() ORDER BY v.effective_at DESC LIMIT 1),
    'region_map', (SELECT jsonb_build_object('id',v.id,'version',v.version,'effective_at',v.effective_at,'tax',v.tax,'countries',v.payload)
      FROM public.platform_region_map_versions v JOIN public.platform_price_approvals a ON a.kind = 'region_map' AND a.version_id = v.id
      WHERE v.effective_at <= now() ORDER BY v.effective_at DESC LIMIT 1),
    'trial_terms', (SELECT jsonb_build_object('id',v.id,'version',v.version,'effective_at',v.effective_at,'tax',v.tax,'terms',v.payload)
      FROM public.platform_trial_term_versions v JOIN public.platform_price_approvals a ON a.kind = 'trial_terms' AND a.version_id = v.id
      WHERE v.effective_at <= now() ORDER BY v.effective_at DESC LIMIT 1)
  )
$$;

-- FR-031: apply-once by idempotency key; an exact replay returns the first row.
CREATE FUNCTION public.platform_price_draft(p_kind text, p_effective timestamptz, p_payload jsonb, p_actor uuid, p_intent text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog SET timezone = 'UTC' AS $$
DECLARE prior public.platform_price_drafts; created uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(223211, 1);
  SELECT * INTO prior FROM public.platform_price_drafts WHERE intent_id = p_intent;
  IF FOUND THEN
    IF prior.drafted_by <> p_actor OR prior.kind IS DISTINCT FROM p_kind
      OR prior.effective_at IS DISTINCT FROM p_effective OR prior.payload IS DISTINCT FROM p_payload THEN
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
    INSERT INTO public.platform_price_drafts(kind, effective_at, payload, drafted_by, intent_id)
      VALUES (p_kind, p_effective, p_payload, p_actor, p_intent) RETURNING id INTO created;
  END IF;
  RETURN jsonb_build_object('ok', true, 'document',
    (SELECT document FROM public.platform_price_version_rows(p_kind) WHERE row_id = created));
END $$;

-- FR-031/FR-032: a different operator approves; approval publishes (FR-025).
CREATE FUNCTION public.platform_price_approve(p_draft uuid, p_actor uuid, p_intent text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog SET timezone = 'UTC' AS $$
DECLARE prior public.platform_price_approvals; draft public.platform_price_drafts;
  latest timestamptz; published jsonb;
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
    SELECT max(effective_at) INTO latest FROM (
      SELECT effective_at FROM public.platform_price_list_versions WHERE draft.kind = 'price_list'
      UNION ALL SELECT effective_at FROM public.platform_region_map_versions WHERE draft.kind = 'region_map'
      UNION ALL SELECT effective_at FROM public.platform_trial_term_versions WHERE draft.kind = 'trial_terms') v;
    IF draft.effective_at <= latest THEN RETURN jsonb_build_object('ok', false, 'reason', 'effective_not_later'); END IF;
    published := public.platform_pricing_publish(draft.kind, draft.effective_at, draft.payload, p_actor::text);
    INSERT INTO public.platform_price_approvals(draft_id, drafted_by, approved_by, intent_id, kind, version_id)
      VALUES (draft.id, draft.drafted_by, p_actor, p_intent, draft.kind, (published->>'id')::uuid);
  END IF;
  RETURN jsonb_build_object('ok', true, 'document',
    (SELECT document FROM public.platform_price_version_rows(draft.kind) WHERE row_id = draft.id));
END $$;

REVOKE ALL ON FUNCTION public.platform_price_version_rows(text),
  public.platform_price_versions(text,uuid,integer), public.platform_price_in_force(),
  public.platform_price_draft(text,timestamptz,jsonb,uuid,text),
  public.platform_price_approve(uuid,uuid,text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.platform_price_versions(text,uuid,integer),
  public.platform_price_in_force(), public.platform_price_draft(text,timestamptz,jsonb,uuid,text),
  public.platform_price_approve(uuid,uuid,text) TO service_role;
COMMIT;
