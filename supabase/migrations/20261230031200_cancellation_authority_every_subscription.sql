-- P8-66 (PROVISIONAL): the cancellation authority of BM-287 is checked for EVERY
-- cancellation, not only where a contracted plan's stored end matched the
-- effective time. One predicate, used by the cancel service and by the trigger.
-- The schools a subscription serves are those its contracted plan instances
-- name; with none, every live school of the tenant. The person needs one live
-- admin or owner role row that reaches every served school (tenant-wide, the
-- school or its group). Only an owner row counts for an archived school.
-- Forward recovery: a later migration replaces these functions; no row changes.
CREATE FUNCTION public.subscription_cancel_authority(
  p_tenant uuid, p_subscription uuid, p_actor uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  WITH contracted AS (
    SELECT i.school_id FROM public.plan_instances i
    WHERE i.tenant_id = p_tenant AND i.subscription_id = p_subscription
      AND i.activation_terms_id IS NOT NULL),
  served AS (
    SELECT s.archived_at, o.id AS org, o.parent_organization_id AS parent
    FROM public.schools s
    JOIN public.organizations o ON o.tenant_id = s.tenant_id AND o.id = s.organization_id
    WHERE s.tenant_id = p_tenant
      AND CASE WHEN EXISTS (SELECT FROM contracted)
            THEN s.id IN (SELECT school_id FROM contracted)
            ELSE s.archived_at IS NULL END)
  SELECT EXISTS (
    SELECT FROM public.tenant_subscription t
    JOIN public.profiles p ON p.tenant_id = t.tenant_id
    JOIN public.user_roles r ON r.tenant_id = t.tenant_id AND r.user_id = p.id
    WHERE t.tenant_id = p_tenant AND t.id = p_subscription AND p.id = p_actor
      AND p.archived_at IS NULL
      AND lower(coalesce(p.status::text, 'active')) NOT IN ('suspended','compromised','archived','disabled')
      AND lower(btrim(r.role::text)) IN ('admin','school_admin','owner','school_owner')
      AND (r.organization_id IS NULL OR EXISTS (SELECT FROM served))
      AND NOT EXISTS (SELECT FROM served v WHERE r.organization_id IS NOT NULL
        AND r.organization_id IS DISTINCT FROM v.org
        AND r.organization_id IS DISTINCT FROM v.parent)
      -- An archived school must not trap the contract: the owner can still end it.
      AND (lower(btrim(r.role::text)) IN ('owner','school_owner') OR (
        NOT EXISTS (SELECT FROM served v WHERE v.archived_at IS NOT NULL)
        AND (EXISTS (SELECT FROM served)
          OR NOT EXISTS (SELECT FROM public.schools x WHERE x.tenant_id = p_tenant)))))
$$;
REVOKE ALL ON FUNCTION public.subscription_cancel_authority(uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.subscription_cancel_authority(uuid, uuid, uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.end_contracted_plan() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  IF NEW.actor_kind IS DISTINCT FROM 'school_admin' OR NOT public.subscription_cancel_authority(
      NEW.tenant_id, NEW.subscription_id, NEW.actor_user_id) THEN
    RAISE EXCEPTION 'SAAS.PLAN.CANCELLATION_NOT_GRANTED' USING ERRCODE = '42501';
  END IF;
  UPDATE public.plan_instances SET status = 'cancelled', updated_at = clock_timestamp(),
      expires_at = least(expires_at, NEW.effective_at)
    WHERE tenant_id = NEW.tenant_id AND subscription_id = NEW.subscription_id
      AND status = 'contracted' AND activation_terms_id IS NOT NULL;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.end_contracted_plan() FROM PUBLIC, anon, authenticated, service_role;
