-- Scope classes:
--   plan_feature_versions CONTROL_PLANE owner: platform plan catalogue
-- Forward recovery: a later migration, never an edit of this one. Stop the
-- writers by revoking EXECUTE on plan_feature_draft and plan_feature_publish
-- from service_role. Versions and catalogue rows are kept.
-- J111: one row per state of a version (DRAFT, then PUBLISHED by another
-- operator). plan_feature_catalog stays the current projection the plan screen
-- reads; after this migration only a publication writes it.
CREATE TABLE public.plan_feature_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  feature_key text NOT NULL CHECK (feature_key ~ '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'),
  version integer NOT NULL CHECK (version > 0),
  state text NOT NULL CHECK (state IN ('DRAFT', 'PUBLISHED')),
  action text NOT NULL CHECK (action IN ('OFFER', 'RETIRE')),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 100),
  description text CHECK (length(description) <= 500),
  kind text NOT NULL CHECK (length(btrim(kind)) BETWEEN 1 AND 50),
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 500),
  drafted_by uuid NOT NULL,
  drafted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  published_by uuid,
  published_at timestamptz,
  intent_id varchar(128) NOT NULL UNIQUE,
  UNIQUE (feature_key, version, state),
  CONSTRAINT plan_feature_publication_complete CHECK (
    num_nonnulls(published_by, published_at) = CASE state WHEN 'PUBLISHED' THEN 2 ELSE 0 END),
  CONSTRAINT plan_feature_second_operator CHECK (published_by <> drafted_by)
);
ALTER TABLE public.plan_feature_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plan_feature_versions FORCE ROW LEVEL SECURITY;
CREATE POLICY plan_feature_versions_deny_direct ON public.plan_feature_versions
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.plan_feature_versions FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.plan_feature_versions TO service_role;
CREATE TRIGGER plan_feature_version_fixed BEFORE UPDATE OR DELETE OR TRUNCATE ON public.plan_feature_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.platform_pricing_immutable();

-- Nothing published the rows that may already exist, so none stays offered.
UPDATE public.plan_feature_catalog SET is_active = false WHERE is_active;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.plan_feature_catalog
  FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.plan_feature_draft(p_actor uuid, p_intent text, p_action text, p_key text,
    p_name text, p_description text, p_kind text, p_reason text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE prior public.plan_feature_versions; current public.plan_feature_versions;
  next_version integer; result uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('feature:' || p_key, 0));
  SELECT * INTO prior FROM public.plan_feature_versions WHERE intent_id = p_intent;
  IF FOUND THEN
    IF prior.state = 'DRAFT' AND (prior.drafted_by, prior.action, prior.feature_key, prior.reason)
         IS NOT DISTINCT FROM (p_actor, p_action, p_key, p_reason)
       AND (p_action = 'RETIRE' OR (prior.name, prior.description, prior.kind)
         IS NOT DISTINCT FROM (p_name, p_description, p_kind)) THEN RETURN prior.id; END IF;
    RETURN NULL;
  END IF;
  IF NOT public.plan_operator_live(p_actor) THEN RETURN NULL; END IF;
  SELECT * INTO current FROM public.plan_feature_versions
    WHERE feature_key = p_key AND state = 'PUBLISHED' ORDER BY version DESC LIMIT 1;
  IF p_action = 'RETIRE' THEN
    IF current.action IS DISTINCT FROM 'OFFER' THEN RETURN NULL; END IF;
    p_name := current.name; p_description := current.description; p_kind := current.kind;
  END IF;
  SELECT coalesce(max(version), 0) + 1 INTO next_version
    FROM public.plan_feature_versions WHERE feature_key = p_key;
  INSERT INTO public.plan_feature_versions(feature_key, version, state, action, name, description,
      kind, reason, drafted_by, intent_id)
    VALUES (p_key, next_version, 'DRAFT', p_action, p_name, p_description, p_kind, p_reason,
      p_actor, p_intent)
    RETURNING id INTO result;
  RETURN result;
END $$;

CREATE FUNCTION public.plan_feature_publish(p_actor uuid, p_intent text, p_draft uuid)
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
      OR current.version >= d.version
      OR (d.action = 'RETIRE' AND current.action IS DISTINCT FROM 'OFFER')
      OR EXISTS (SELECT FROM public.plan_feature_versions WHERE intent_id = p_intent)
    THEN RETURN NULL; END IF;
  INSERT INTO public.plan_feature_versions(feature_key, version, state, action, name, description,
      kind, reason, drafted_by, drafted_at, published_by, published_at, intent_id)
    VALUES (d.feature_key, d.version, 'PUBLISHED', d.action, d.name, d.description, d.kind,
      d.reason, d.drafted_by, d.drafted_at, p_actor, clock_timestamp(), p_intent)
    RETURNING id INTO result;
  INSERT INTO public.plan_feature_catalog(key, name, description, category, is_active)
    VALUES (d.feature_key, d.name, d.description, d.kind, d.action = 'OFFER')
    ON CONFLICT (key) DO UPDATE SET name = excluded.name, description = excluded.description,
      category = excluded.category, is_active = excluded.is_active;
  RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.plan_feature_draft(uuid,text,text,text,text,text,text,text),
  public.plan_feature_publish(uuid,text,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.plan_feature_draft(uuid,text,text,text,text,text,text,text),
  public.plan_feature_publish(uuid,text,uuid) TO service_role;
