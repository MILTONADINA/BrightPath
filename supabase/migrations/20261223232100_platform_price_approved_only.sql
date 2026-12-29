-- Feature 36 FR-025, FR-026, FR-029, FR-031, FR-033: every price read, quote
-- and acceptance uses approved versions in force; publication happens only
-- through the two-operator approval; a version that has not taken effect is
-- superseded by a later approval, never edited.
-- Functions only: no table, column or row changes. Every earlier row stays,
-- and an accepted quote keeps the amount it was accepted at.
-- Forward recovery: replace these functions again in a new migration; approve a
-- correction for a wrong price. Never rewrite a version or an approval.
BEGIN;

-- The public read, and through it the quote and the acceptance. In force means
-- approved, effective by the asked time AND by the transaction time.
CREATE OR REPLACE FUNCTION public.platform_pricing_public_prices(at_time timestamptz)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog SET timezone = 'UTC' AS $$
  SELECT jsonb_build_object(
    'price_list', (SELECT jsonb_build_object('id',id,'version',version,'effective_at',effective_at,'tax',tax,'prices',payload)
      FROM public.platform_price_list_versions
      JOIN public.platform_price_approvals a ON a.kind = 'price_list' AND a.version_id = platform_price_list_versions.id
      WHERE effective_at <= at_time AND effective_at <= now() ORDER BY version DESC LIMIT 1),
    'region_map', (SELECT jsonb_build_object('id',id,'version',version,'effective_at',effective_at,'tax',tax,'countries',payload)
      FROM public.platform_region_map_versions
      JOIN public.platform_price_approvals a ON a.kind = 'region_map' AND a.version_id = platform_region_map_versions.id
      WHERE effective_at <= at_time AND effective_at <= now() ORDER BY version DESC LIMIT 1),
    'trial_terms', (SELECT jsonb_build_object('id',id,'version',version,'effective_at',effective_at,'tax',tax,'terms',payload)
      FROM public.platform_trial_term_versions
      JOIN public.platform_price_approvals a ON a.kind = 'trial_terms' AND a.version_id = platform_trial_term_versions.id
      WHERE effective_at <= at_time AND effective_at <= now() ORDER BY version DESC LIMIT 1)
  )
$$;

CREATE OR REPLACE FUNCTION public.platform_price_in_force()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog SET timezone = 'UTC' AS $$
  SELECT jsonb_build_object(
    'price_list', (SELECT jsonb_build_object('id',v.id,'version',v.version,'effective_at',v.effective_at,'tax',v.tax,'prices',v.payload)
      FROM public.platform_price_list_versions v JOIN public.platform_price_approvals a ON a.kind = 'price_list' AND a.version_id = v.id
      WHERE v.effective_at <= now() ORDER BY v.version DESC LIMIT 1),
    'region_map', (SELECT jsonb_build_object('id',v.id,'version',v.version,'effective_at',v.effective_at,'tax',v.tax,'countries',v.payload)
      FROM public.platform_region_map_versions v JOIN public.platform_price_approvals a ON a.kind = 'region_map' AND a.version_id = v.id
      WHERE v.effective_at <= now() ORDER BY v.version DESC LIMIT 1),
    'trial_terms', (SELECT jsonb_build_object('id',v.id,'version',v.version,'effective_at',v.effective_at,'tax',v.tax,'terms',v.payload)
      FROM public.platform_trial_term_versions v JOIN public.platform_price_approvals a ON a.kind = 'trial_terms' AND a.version_id = v.id
      WHERE v.effective_at <= now() ORDER BY v.version DESC LIMIT 1)
  )
$$;

-- Publication: not in the past, and at an instant no other version of the kind
-- holds. A version still waiting for its time no longer blocks a correction.
-- Static statements, one per kind.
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
    INSERT INTO public.platform_price_list_versions(version,effective_at,published_by,payload,tax)
      VALUES ((SELECT coalesce(max(v.version), 0) + 1 FROM public.platform_price_list_versions v),
        effective, actor, payload, NULL)
      RETURNING jsonb_build_object('id',id,'version',version,'effective_at',effective_at) INTO result;
  ELSIF kind = 'region_map' THEN
    INSERT INTO public.platform_region_map_versions(version,effective_at,published_by,payload,tax)
      VALUES ((SELECT coalesce(max(v.version), 0) + 1 FROM public.platform_region_map_versions v),
        effective, actor, payload, NULL)
      RETURNING jsonb_build_object('id',id,'version',version,'effective_at',effective_at) INTO result;
  ELSE
    INSERT INTO public.platform_trial_term_versions(version,effective_at,published_by,payload,tax)
      VALUES ((SELECT coalesce(max(v.version), 0) + 1 FROM public.platform_trial_term_versions v),
        effective, actor, payload, NULL)
      RETURNING jsonb_build_object('id',id,'version',version,'effective_at',effective_at) INTO result;
  END IF;
  RETURN result;
END $$;

-- FR-026: no role publishes on its own; platform_price_approve still does,
-- because it runs as the functions' owner.
REVOKE ALL ON FUNCTION public.platform_pricing_publish(text,timestamptz,jsonb,text)
  FROM PUBLIC, anon, authenticated, service_role;

-- A draft may replace a scheduled approved version only when it was written
-- after that approval: a stale draft never cancels a newer decision.
CREATE OR REPLACE FUNCTION public.platform_price_approve(p_draft uuid, p_actor uuid, p_intent text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog SET timezone = 'UTC' AS $$
DECLARE prior public.platform_price_approvals; draft public.platform_price_drafts; published jsonb;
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
    published := public.platform_pricing_publish(draft.kind, draft.effective_at, draft.payload, p_actor::text);
    INSERT INTO public.platform_price_approvals(draft_id, drafted_by, approved_by, intent_id, kind, version_id)
      VALUES (draft.id, draft.drafted_by, p_actor, p_intent, draft.kind, (published->>'id')::uuid);
  END IF;
  RETURN jsonb_build_object('ok', true, 'document',
    (SELECT document FROM public.platform_price_version_rows(draft.kind) WHERE row_id = draft.id));
END $$;

-- An approved version replaced before its time is listed as superseded: a
-- later-published approved version has an earlier effective time.
CREATE OR REPLACE FUNCTION public.platform_price_version_rows(p_kind text)
RETURNS TABLE (row_id uuid, document jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog SET timezone = 'UTC' AS $$
  WITH published AS (
    SELECT id, version, effective_at, published_at, payload FROM public.platform_price_list_versions WHERE p_kind = 'price_list'
    UNION ALL SELECT id, version, effective_at, published_at, payload FROM public.platform_region_map_versions WHERE p_kind = 'region_map'
    UNION ALL SELECT id, version, effective_at, published_at, payload FROM public.platform_trial_term_versions WHERE p_kind = 'trial_terms'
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
    FROM published v
    WHERE NOT EXISTS (SELECT 1 FROM public.platform_price_approvals a WHERE a.kind = p_kind AND a.version_id = v.id)
$$;
COMMIT;
