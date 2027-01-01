-- Feature 36 FR-032: only the newest draft of a kind is approved, and an
-- approval intent stores the versions it names as replaced, so the same intent
-- with other content is refused. Rules of FR-031 are otherwise unchanged.
-- Forward recovery: replace the function again in a new migration; the added
-- column may stay. A refused draft is still a draft.
BEGIN;

ALTER TABLE public.platform_price_approvals
  ADD COLUMN IF NOT EXISTS replaces uuid[] NOT NULL DEFAULT '{}';

CREATE OR REPLACE FUNCTION public.platform_price_approve(p_draft uuid, p_actor uuid, p_intent text, p_replaces uuid[])
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog SET timezone = 'UTC' AS $$
DECLARE prior public.platform_price_approvals; draft public.platform_price_drafts; published jsonb;
  cancelled uuid[]; stated uuid[];
BEGIN
  PERFORM pg_advisory_xact_lock(223211, 1);
  SELECT coalesce(array_agg(DISTINCT named ORDER BY named), '{}') INTO stated
    FROM unnest(p_replaces) AS named;
  SELECT * INTO prior FROM public.platform_price_approvals WHERE intent_id = p_intent;
  IF FOUND AND (prior.draft_id <> p_draft OR prior.approved_by <> p_actor OR prior.replaces <> stated) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'intent_conflict');
  END IF;
  SELECT * INTO draft FROM public.platform_price_drafts WHERE id = p_draft;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'reason', 'not_found'); END IF;
  IF prior.draft_id IS NULL THEN
    IF draft.drafted_by = p_actor THEN RETURN jsonb_build_object('ok', false, 'reason', 'same_person'); END IF;
    IF EXISTS (SELECT 1 FROM public.platform_price_approvals WHERE draft_id = p_draft) THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'already_approved');
    END IF;
    IF EXISTS (
      SELECT 1 FROM public.platform_price_drafts newer
      WHERE newer.kind = draft.kind AND newer.drafted_at > draft.drafted_at
    ) THEN RETURN jsonb_build_object('ok', false, 'reason', 'not_newest_draft'); END IF;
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
    IF stated IS DISTINCT FROM cancelled THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'supersedes_not_stated', 'would_supersede', to_jsonb(cancelled));
    END IF;
    published := public.platform_pricing_publish(draft.kind, draft.effective_at, draft.payload, p_actor::text);
    INSERT INTO public.platform_price_approvals(draft_id, drafted_by, approved_by, intent_id, kind, version_id, replaces)
      VALUES (draft.id, draft.drafted_by, p_actor, p_intent, draft.kind, (published->>'id')::uuid, stated);
  END IF;
  RETURN jsonb_build_object('ok', true, 'document',
    (SELECT document FROM public.platform_price_version_rows(draft.kind) WHERE row_id = draft.id));
END $$;

REVOKE ALL ON FUNCTION public.platform_price_approve(uuid,uuid,text,uuid[])
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.platform_price_approve(uuid,uuid,text,uuid[]) TO service_role;
COMMIT;
