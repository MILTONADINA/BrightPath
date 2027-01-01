-- Feature 36 J135 (FR-010): the governed lifecycle of the versioned
-- entitlement -> operation map. One operator drafts a whole map version, a
-- different one publishes it; the two functions below are the only writers.
-- Additive: no existing row changes. The table stays the closed
-- platform catalogue of 20261110124517 (no tenant or school data, so no
-- tenant_id); row security and its deny-direct policy are unchanged.
-- Forward recovery: a later migration, never an edit of this one. Stop the
-- writers by revoking EXECUTE on entitlement_operation_map_draft and
-- entitlement_operation_map_publish from service_role. Drafts and approved
-- versions are kept; an existing suspension keeps the operations it resolved.
ALTER TABLE public.entitlement_operation_maps
  ADD COLUMN drafted_by uuid,
  ADD COLUMN draft_intent varchar(128),
  ADD COLUMN publication_intent varchar(128);
CREATE INDEX idx_entitlement_operation_maps_draft_intent
  ON public.entitlement_operation_maps (draft_intent);
CREATE INDEX idx_entitlement_operation_maps_publication_intent
  ON public.entitlement_operation_maps (publication_intent);

-- PROVISIONAL (J135): the map is picked from the release operation catalogue,
-- whose ids are dotted lower case; the earlier upper-case form stays valid.
ALTER TABLE public.entitlement_operation_maps
  DROP CONSTRAINT entitlement_operation_maps_operation_id_check,
  ADD CONSTRAINT entitlement_operation_maps_operation_id_check CHECK (
    operation_id ~ '^([A-Z][A-Z0-9_]{1,127}|[a-z][a-z0-9_]*(\.[a-z0-9_]+)+)$');

REVOKE ALL ON public.entitlement_operation_maps FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.entitlement_operation_maps TO service_role;

CREATE FUNCTION public.entitlement_operation_map_fixed() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  RAISE EXCEPTION 'approved entitlement operation maps are immutable'
    USING ERRCODE = 'insufficient_privilege';
END $$;
CREATE TRIGGER entitlement_operation_maps_approved_fixed
  BEFORE UPDATE ON public.entitlement_operation_maps
  FOR EACH ROW WHEN (OLD.state <> 'draft')
  EXECUTE FUNCTION public.entitlement_operation_map_fixed();

CREATE FUNCTION public.entitlement_operation_map_draft(p_actor uuid, p_intent text,
    p_reason text, p_keys text[], p_operations text[])
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE prior integer; next_version integer;
BEGIN
  -- One lock for the whole catalogue: version numbers and intents are global.
  PERFORM pg_advisory_xact_lock(hashtextextended('entitlement-operation-map', 0));
  IF NOT public.plan_operator_live(p_actor)
     OR cardinality(p_keys) NOT BETWEEN 1 AND 1000
     OR cardinality(p_keys) <> cardinality(p_operations) THEN RETURN NULL; END IF;
  SELECT map_version INTO prior FROM public.entitlement_operation_maps
    WHERE draft_intent = p_intent LIMIT 1;
  IF FOUND THEN
    IF (SELECT bool_and(drafted_by = p_actor AND source_ref = p_reason
          AND (entitlement_key, operation_id) IN (SELECT * FROM unnest(p_keys, p_operations)))
        AND count(*) = cardinality(p_keys)
        FROM public.entitlement_operation_maps WHERE map_version = prior)
    THEN RETURN prior; END IF;
    RETURN NULL;
  END IF;
  IF EXISTS (SELECT FROM public.entitlement_operation_maps WHERE publication_intent = p_intent)
     OR EXISTS (SELECT FROM unnest(p_keys) k WHERE NOT EXISTS (
       SELECT FROM public.plan_feature_catalog f WHERE f.key = k AND f.is_active)) THEN
    RETURN NULL;
  END IF;
  SELECT coalesce(max(map_version), 0) + 1 INTO next_version
    FROM public.entitlement_operation_maps;
  INSERT INTO public.entitlement_operation_maps(map_version, entitlement_key,
      operation_id, state, source_ref, drafted_by, draft_intent)
    SELECT next_version, k, o, 'draft', p_reason, p_actor, p_intent
    FROM unnest(p_keys, p_operations) AS entry(k, o);
  RETURN next_version;
END $$;

CREATE FUNCTION public.entitlement_operation_map_publish(p_actor uuid, p_intent text,
    p_version integer)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('entitlement-operation-map', 0));
  IF NOT public.plan_operator_live(p_actor) THEN RETURN NULL; END IF;
  IF EXISTS (SELECT FROM public.entitlement_operation_maps WHERE publication_intent = p_intent) THEN
    IF EXISTS (SELECT FROM public.entitlement_operation_maps WHERE map_version = p_version
        AND publication_intent = p_intent AND approved_by = p_actor) THEN RETURN p_version; END IF;
    RETURN NULL;
  END IF;
  -- A row with no recorded drafter cannot prove two people, so never publishes.
  IF NOT EXISTS (SELECT FROM public.entitlement_operation_maps WHERE map_version = p_version)
     OR EXISTS (SELECT FROM public.entitlement_operation_maps WHERE map_version = p_version
       AND (state <> 'draft' OR drafted_by IS NULL OR drafted_by = p_actor))
     OR EXISTS (SELECT FROM public.entitlement_operation_maps WHERE draft_intent = p_intent)
     -- Only the newest version is published: a later draft supersedes this one.
     OR EXISTS (SELECT FROM public.entitlement_operation_maps WHERE map_version > p_version)
  THEN RETURN NULL; END IF;
  UPDATE public.entitlement_operation_maps
    SET state = 'approved', approved_by = p_actor, approved_at = clock_timestamp(),
        publication_intent = p_intent
    WHERE map_version = p_version;
  RETURN p_version;
END $$;
REVOKE ALL ON FUNCTION public.entitlement_operation_map_draft(uuid,text,text,text[],text[]),
  public.entitlement_operation_map_publish(uuid,text,integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.entitlement_operation_map_draft(uuid,text,text,text[],text[]),
  public.entitlement_operation_map_publish(uuid,text,integer) TO service_role;
