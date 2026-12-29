-- Feature 36 FR-031: an approval names every scheduled price version it
-- replaces. An approval dated before a scheduled approved version cancels that
-- version; it is now refused unless the approver named exactly those versions,
-- so a scheduled price is never dropped without anyone being told. Which
-- version is in force is unchanged (FR-025, FR-033).
-- Functions only: no table, column or row changes.
-- Forward recovery: replace these functions again in a new migration. A draft
-- that was refused is still a draft and can be approved by naming the versions.
BEGIN;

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
    published := public.platform_pricing_publish(draft.kind, draft.effective_at, draft.payload, p_actor::text);
    INSERT INTO public.platform_price_approvals(draft_id, drafted_by, approved_by, intent_id, kind, version_id)
      VALUES (draft.id, draft.drafted_by, p_actor, p_intent, draft.kind, (published->>'id')::uuid);
  END IF;
  RETURN jsonb_build_object('ok', true, 'document',
    (SELECT document FROM public.platform_price_version_rows(draft.kind) WHERE row_id = draft.id));
END $$;

-- The earlier signature names nothing, so it can never cancel a version.
CREATE OR REPLACE FUNCTION public.platform_price_approve(p_draft uuid, p_actor uuid, p_intent text)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog SET timezone = 'UTC' AS $$
  SELECT public.platform_price_approve(p_draft, p_actor, p_intent, '{}'::uuid[])
$$;

REVOKE ALL ON FUNCTION public.platform_price_approve(uuid,uuid,text,uuid[])
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.platform_price_approve(uuid,uuid,text,uuid[]) TO service_role;
COMMIT;
