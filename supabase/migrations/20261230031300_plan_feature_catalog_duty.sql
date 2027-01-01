-- Feature 36 J135: plan_feature_catalog is written by the plan duty, drafted by
-- one operator and published by another.
-- Scope classes:
--   plan_feature_drafts CONTROL_PLANE owner: platform plan catalogue
-- Forward recovery: a later migration, never an edit of this one. Stop the
-- writers by revoking EXECUTE on plan_feature_draft and plan_feature_publish
-- from service_role; restore, only if a reviewed need remains, the revoked
-- write grants and policies on plan_feature_catalog. Drafts are kept.
CREATE TABLE public.plan_feature_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  feature_key text NOT NULL CHECK (feature_key ~ '^[a-z0-9][a-z0-9._-]{0,99}$'),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 200),
  description text CHECK (length(description) <= 500),
  is_active boolean NOT NULL,
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 500),
  drafted_by uuid NOT NULL,
  drafted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  intent_id varchar(128) NOT NULL UNIQUE,
  published_by uuid,
  publication_intent varchar(128) UNIQUE,
  published_at timestamptz,
  CONSTRAINT plan_feature_publication_complete CHECK (
    num_nonnulls(published_by, publication_intent, published_at) IN (0,3)),
  CONSTRAINT plan_feature_second_operator CHECK (published_by IS DISTINCT FROM drafted_by)
);
ALTER TABLE public.plan_feature_drafts ENABLE ROW LEVEL SECURITY;
CREATE POLICY plan_feature_drafts_deny_direct ON public.plan_feature_drafts
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.plan_feature_drafts FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.plan_feature_drafts TO service_role;

-- The catalogue itself is no longer written by any client or by the backend role.
DROP POLICY IF EXISTS plan_feature_catalog_admin_insert ON public.plan_feature_catalog;
DROP POLICY IF EXISTS plan_feature_catalog_admin_update ON public.plan_feature_catalog;
DROP POLICY IF EXISTS plan_feature_catalog_admin_delete ON public.plan_feature_catalog;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.plan_feature_catalog
  FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.plan_feature_draft(p_actor uuid, p_intent text, p_key text, p_name text,
    p_description text, p_active boolean, p_reason text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE prior public.plan_feature_drafts; result uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('plan-feature-catalog', 0));
  SELECT * INTO prior FROM public.plan_feature_drafts WHERE intent_id = p_intent;
  IF FOUND THEN
    IF (prior.drafted_by, prior.feature_key, prior.name, prior.description, prior.is_active, prior.reason)
       IS NOT DISTINCT FROM (p_actor, p_key, p_name, p_description, p_active, p_reason) THEN RETURN prior.id; END IF;
    RETURN NULL;
  END IF;
  IF NOT public.plan_operator_live(p_actor)
     OR EXISTS (SELECT FROM public.plan_feature_drafts WHERE publication_intent = p_intent) THEN RETURN NULL; END IF;
  INSERT INTO public.plan_feature_drafts(feature_key, name, description, is_active, reason, drafted_by, intent_id)
    VALUES (p_key, p_name, p_description, p_active, p_reason, p_actor, p_intent) RETURNING id INTO result;
  RETURN result;
END $$;

CREATE FUNCTION public.plan_feature_publish(p_actor uuid, p_intent text, p_draft uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE d public.plan_feature_drafts;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('plan-feature-catalog', 0));
  SELECT * INTO d FROM public.plan_feature_drafts WHERE id = p_draft FOR UPDATE;
  IF NOT FOUND OR d.drafted_by = p_actor THEN RETURN NULL; END IF;
  IF d.published_by IS NOT NULL THEN
    IF d.published_by = p_actor AND d.publication_intent = p_intent THEN RETURN d.id; END IF;
    RETURN NULL;
  END IF;
  IF NOT public.plan_operator_live(p_actor)
     OR EXISTS (SELECT FROM public.plan_feature_drafts WHERE intent_id = p_intent OR publication_intent = p_intent)
     OR EXISTS (SELECT FROM public.plan_feature_drafts n WHERE n.feature_key = d.feature_key AND n.drafted_at > d.drafted_at)
  THEN RETURN NULL; END IF;
  INSERT INTO public.plan_feature_catalog(key, name, description, is_active)
    VALUES (d.feature_key, d.name, d.description, d.is_active)
    ON CONFLICT (key) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description,
      is_active = EXCLUDED.is_active;
  UPDATE public.plan_feature_drafts SET published_by = p_actor, publication_intent = p_intent,
    published_at = clock_timestamp() WHERE id = d.id;
  RETURN d.id;
END $$;
REVOKE ALL ON FUNCTION public.plan_feature_draft(uuid,text,text,text,text,boolean,text),
  public.plan_feature_publish(uuid,text,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.plan_feature_draft(uuid,text,text,text,text,boolean,text),
  public.plan_feature_publish(uuid,text,uuid) TO service_role;
