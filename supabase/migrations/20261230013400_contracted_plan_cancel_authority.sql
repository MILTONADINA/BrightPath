-- BM-287 (J108): the cancellation trigger asked for a SCHOOL grant
-- saas.subscription.cancel that no writer issues, so a contracted plan could
-- never be cancelled. The only writer of subscription_cancellations is the
-- tenant cancel route, which admits a live admin or owner role row; the trigger
-- now holds exactly that authority, narrowed to the tenant-wide row, the
-- contracted school or its group. When the school is archived only the owner
-- row counts. No new writer of access_grants.
CREATE OR REPLACE FUNCTION public.end_contracted_plan() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE instance public.plan_instances;
BEGIN
  FOR instance IN SELECT i.* FROM public.plan_instances i
    JOIN public.tenant_subscription s ON s.tenant_id = i.tenant_id AND s.id = i.subscription_id
    WHERE i.tenant_id = NEW.tenant_id AND i.subscription_id = NEW.subscription_id
      AND i.status = 'contracted' AND i.activation_terms_id IS NOT NULL
      AND s.status = 'cancelled' AND s.current_period_end = NEW.effective_at
    FOR UPDATE OF i
  LOOP
    IF NEW.actor_kind IS DISTINCT FROM 'school_admin' OR NOT EXISTS (
      SELECT FROM public.schools s
        JOIN public.organizations o ON o.tenant_id = s.tenant_id AND o.id = s.organization_id
        JOIN public.profiles p ON p.tenant_id = s.tenant_id
        JOIN public.user_roles r ON r.tenant_id = s.tenant_id AND r.user_id = p.id
      WHERE s.tenant_id = NEW.tenant_id AND s.id = instance.school_id
        -- An archived school must not trap the contract: the owner can still end it.
        AND (s.archived_at IS NULL OR lower(btrim(r.role::text)) IN ('owner','school_owner'))
        AND p.id = NEW.actor_user_id AND p.archived_at IS NULL
        AND lower(coalesce(p.status::text, 'active')) NOT IN ('suspended','compromised','archived','disabled')
        AND lower(btrim(r.role::text)) IN ('admin','school_admin','owner','school_owner')
        AND (r.organization_id IS NULL OR r.organization_id IN (o.id, o.parent_organization_id))
    ) THEN
      RAISE EXCEPTION 'SAAS.PLAN.CANCELLATION_NOT_GRANTED' USING ERRCODE = '42501';
    END IF;
    UPDATE public.plan_instances SET status = 'cancelled', updated_at = clock_timestamp(),
        expires_at = least(expires_at, NEW.effective_at)
      WHERE tenant_id = NEW.tenant_id AND school_id = instance.school_id
        AND subscription_id = NEW.subscription_id AND id = instance.id;
  END LOOP;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.end_contracted_plan() FROM PUBLIC, anon, authenticated, service_role;
