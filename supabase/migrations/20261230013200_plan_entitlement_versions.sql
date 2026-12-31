-- Scope classes:
--   plan_entitlement_drafts CONTROL_PLANE owner: platform plan catalogue
-- Forward recovery: a later migration, never an edit of this one. Stop the
-- writers by revoking EXECUTE on plan_entitlement_draft and
-- plan_entitlement_publish from service_role; restore, only if a reviewed need
-- remains, the revoked service_role grants on plan_entitlements and the
-- replaced unique index plan_entitlements_plan_tier_feature_key_key (first
-- reduce each tier and feature to one row). Drafts and publications are kept.
-- J091: platform catalogue, not school access. The legacy rows remain unversioned.
CREATE TABLE public.plan_entitlement_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_tier text NOT NULL REFERENCES public.plan_definitions(tier),
  feature_key text NOT NULL CHECK (feature_key ~ '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'),
  is_enabled boolean NOT NULL,
  limit_value integer CHECK (limit_value >= 0),
  price_list_version_id uuid NOT NULL REFERENCES public.platform_price_list_versions(id),
  effective_at timestamptz NOT NULL CHECK (isfinite(effective_at)),
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 500),
  drafted_by uuid NOT NULL,
  drafted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  intent_id varchar(128) NOT NULL UNIQUE
);
ALTER TABLE public.plan_entitlement_drafts ENABLE ROW LEVEL SECURITY;
CREATE POLICY plan_entitlement_drafts_deny_direct ON public.plan_entitlement_drafts
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
ALTER TABLE public.plan_entitlements
  ADD COLUMN draft_id uuid UNIQUE REFERENCES public.plan_entitlement_drafts(id),
  ADD COLUMN published_by uuid,
  ADD COLUMN publication_intent varchar(128) UNIQUE,
  ADD COLUMN version integer CHECK (version > 0),
  ADD COLUMN effective_at timestamptz,
  ADD CONSTRAINT entitlement_publication_complete CHECK (
    num_nonnulls(draft_id, published_by, publication_intent, version, effective_at) IN (0,5));
CREATE UNIQUE INDEX entitlement_legacy_feature ON public.plan_entitlements(plan_tier, feature_key) WHERE draft_id IS NULL;
CREATE UNIQUE INDEX entitlement_version ON public.plan_entitlements(plan_tier, feature_key, version);
CREATE UNIQUE INDEX entitlement_effective ON public.plan_entitlements(plan_tier, feature_key, effective_at);
DROP INDEX public.plan_entitlements_plan_tier_feature_key_key;

REVOKE ALL ON public.plan_entitlement_drafts, public.plan_entitlements FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.plan_entitlement_drafts, public.plan_entitlements TO service_role;
CREATE TRIGGER entitlement_draft_fixed BEFORE UPDATE OR DELETE OR TRUNCATE ON public.plan_entitlement_drafts
  FOR EACH STATEMENT EXECUTE FUNCTION public.platform_pricing_immutable();
CREATE TRIGGER entitlement_publication_fixed BEFORE UPDATE OR DELETE OR TRUNCATE ON public.plan_entitlements
  FOR EACH STATEMENT EXECUTE FUNCTION public.platform_pricing_immutable();

-- Mirror the live operator predicate at the write boundary, after lock waits.
CREATE FUNCTION public.plan_operator_live(actor uuid) RETURNS boolean
LANGUAGE sql VOLATILE SET search_path = pg_catalog AS $$
  SELECT EXISTS (SELECT FROM public.access_grants g JOIN public.profiles p ON p.id = g.principal_id
    WHERE p.id = actor AND p.tenant_id IS NULL AND p.archived_at IS NULL AND coalesce(p.status,'active') = 'active'
      AND g.tenant_id IS NULL AND g.organization_id IS NULL AND g.scope_kind = 'PLATFORM'
      AND g.role = 'platform_operator' AND g.status = 'ACTIVE' AND g.effective_from <= clock_timestamp()
      AND (g.effective_to IS NULL OR g.effective_to > clock_timestamp())
      AND NOT EXISTS (SELECT FROM public.platform_grant_revocations r WHERE r.grant_id = g.id))
$$;
REVOKE ALL ON FUNCTION public.plan_operator_live(uuid) FROM PUBLIC, anon, authenticated, service_role;

-- The immutable publication itself records the decision, actor, intent and draft provenance.
CREATE FUNCTION public.plan_entitlement_draft(p_actor uuid, p_intent text, p_tier text, p_feature text,
    p_enabled boolean, p_limit integer, p_effective timestamptz, p_reason text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE prior public.plan_entitlement_drafts; price_id uuid; result uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('entitlement:' || p_intent, 0));
  SELECT * INTO prior FROM public.plan_entitlement_drafts WHERE intent_id = p_intent;
  IF FOUND THEN
    IF (prior.drafted_by, prior.plan_tier, prior.feature_key, prior.is_enabled, prior.limit_value, prior.effective_at, prior.reason)
       IS NOT DISTINCT FROM (p_actor, p_tier, p_feature, p_enabled, p_limit, p_effective, p_reason) THEN RETURN prior.id; END IF;
    RETURN NULL;
  END IF;
  price_id := (public.platform_price_in_force()->'price_list'->>'id')::uuid;
  IF NOT public.plan_operator_live(p_actor) OR price_id IS NULL OR p_effective < clock_timestamp()
     OR EXISTS (SELECT FROM public.plan_entitlements WHERE publication_intent = p_intent)
     OR NOT EXISTS (SELECT FROM public.plan_definitions WHERE tier = p_tier AND status = 'active')
     OR NOT EXISTS (SELECT FROM public.plan_feature_catalog WHERE key = p_feature AND is_active) THEN RETURN NULL; END IF;
  INSERT INTO public.plan_entitlement_drafts(plan_tier, feature_key, is_enabled, limit_value,
      price_list_version_id, effective_at, reason, drafted_by, intent_id)
    VALUES (p_tier, p_feature, p_enabled, p_limit, price_id, p_effective, p_reason, p_actor, p_intent)
    RETURNING id INTO result;
  RETURN result;
END $$;

CREATE FUNCTION public.plan_entitlement_publish(p_actor uuid, p_intent text, p_draft uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE d public.plan_entitlement_drafts; next_version integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('entitlement:' || p_intent, 0));
  SELECT * INTO d FROM public.plan_entitlement_drafts WHERE id = p_draft FOR UPDATE;
  IF NOT FOUND OR d.drafted_by = p_actor THEN RETURN NULL; END IF;
  IF EXISTS (SELECT FROM public.plan_entitlements WHERE draft_id = d.id AND published_by = p_actor
      AND publication_intent = p_intent) THEN RETURN d.id; END IF;
  PERFORM 1 FROM public.plan_definitions WHERE tier = d.plan_tier AND status = 'active' FOR UPDATE;
  IF NOT FOUND OR NOT public.plan_operator_live(p_actor) OR d.effective_at < clock_timestamp()
      OR d.price_list_version_id IS DISTINCT FROM (public.platform_price_in_force()->'price_list'->>'id')::uuid
      OR EXISTS (SELECT FROM public.plan_entitlement_drafts WHERE intent_id = p_intent)
      OR EXISTS (SELECT FROM public.plan_entitlements WHERE publication_intent = p_intent OR draft_id = d.id
        OR (plan_tier = d.plan_tier AND feature_key = d.feature_key AND (effective_at = d.effective_at OR created_at > d.drafted_at)))
    THEN RETURN NULL; END IF;
  SELECT coalesce(max(version),0)+1 INTO next_version FROM public.plan_entitlements
    WHERE plan_tier = d.plan_tier AND feature_key = d.feature_key;
  INSERT INTO public.plan_entitlements(plan_tier, feature_key, is_enabled, limit_value, draft_id,
      published_by, publication_intent, version, effective_at, created_at)
    VALUES (d.plan_tier, d.feature_key, d.is_enabled, d.limit_value, d.id,
      p_actor, p_intent, next_version, d.effective_at, clock_timestamp());
  RETURN d.id;
END $$;
REVOKE ALL ON FUNCTION public.plan_entitlement_draft(uuid,text,text,text,boolean,integer,timestamptz,text),
  public.plan_entitlement_publish(uuid,text,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.plan_entitlement_draft(uuid,text,text,text,boolean,integer,timestamptz,text),
  public.plan_entitlement_publish(uuid,text,uuid) TO service_role;

-- Highest publication sequence already effective wins, including corrections to scheduled versions.
CREATE VIEW public.current_plan_entitlements WITH (security_invoker = true) AS
  SELECT DISTINCT ON (e.plan_tier, e.feature_key) e.plan_tier, e.feature_key, e.is_enabled, e.limit_value
  FROM public.plan_entitlements e
  WHERE e.draft_id IS NULL OR e.effective_at <= now()
  ORDER BY e.plan_tier, e.feature_key, e.version DESC NULLS LAST;
REVOKE ALL ON public.current_plan_entitlements FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.current_plan_entitlements TO service_role;
