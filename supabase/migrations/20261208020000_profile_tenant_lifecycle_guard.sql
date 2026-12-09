-- CTO-TENANT-BIND-002 amends R10's unconditional immutability, not import custody.
-- Forward recovery: keep writers quiesced and repair by another migration; never
-- disable these guards or clear a departed tenant without revoking its authority.
-- No RLS, table grants or client policies are changed.
BEGIN;

-- Legacy lifecycle membership is an extant public.user_roles row: that table has
-- no status/expiry column and removal is DELETE. Also recognize current grants
-- from the newer canonical capability store; revoked/expired/scheduled grants
-- are not active. STABLE uses the calling statement's snapshot, not a later CTE
-- or statement that creates a membership after the profile update.
CREATE FUNCTION public.profile_has_active_tenant_membership(subject uuid, tenant uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles r
    WHERE r.user_id = subject AND r.tenant_id = tenant)
  OR EXISTS (SELECT 1 FROM public.access_grants g
    WHERE g.principal_id = subject AND g.tenant_id = tenant
      AND g.status = 'ACTIVE' AND g.effective_from <= statement_timestamp()
      AND (g.effective_to IS NULL OR g.effective_to > statement_timestamp())
      AND NOT EXISTS (SELECT 1 FROM public.access_grant_revocations r
        WHERE r.tenant_id = tenant AND r.grant_id = g.id))
$$;
REVOKE ALL ON FUNCTION public.profile_has_active_tenant_membership(uuid,uuid) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.guard_profile_tenant_binding() RETURNS trigger
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.tenant_id IS NOT DISTINCT FROM OLD.tenant_id THEN RETURN NEW; END IF;
  IF OLD.tenant_id IS NULL THEN
    IF COALESCE(current_setting('app.tenant_bind_reason', true), '') NOT IN
        ('invitation_accept', 'provisioning_create', 'tenant_onboarding') THEN
      RAISE EXCEPTION 'Profile tenant binding reason is required' USING ERRCODE = '23514';
    END IF;
  ELSE
    IF COALESCE(current_setting('app.tenant_bind_reason', true), '') NOT IN
        ('deprovision', 'gdpr_erasure') THEN
      RAISE EXCEPTION 'Profile tenant is immutable outside governed lifecycle' USING ERRCODE = '23514';
    END IF;
    IF NEW.tenant_id IS NOT NULL AND NOT
        public.profile_has_active_tenant_membership(NEW.id, NEW.tenant_id) THEN
      RAISE EXCEPTION 'Profile destination requires a prior active membership' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE FUNCTION public.check_profile_tenant_departure() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF public.profile_has_active_tenant_membership(OLD.id, OLD.tenant_id) THEN
    RAISE EXCEPTION 'Profile departed tenant still has active membership' USING ERRCODE = '23514';
  END IF;
  IF NEW.tenant_id IS NOT NULL AND NOT
      public.profile_has_active_tenant_membership(NEW.id, NEW.tenant_id) THEN
    RAISE EXCEPTION 'Profile destination membership must survive commit' USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END;
$$;
CREATE CONSTRAINT TRIGGER profiles_tenant_departure_guard
AFTER UPDATE ON public.profiles DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW WHEN (OLD.tenant_id IS NOT NULL AND NEW.tenant_id IS DISTINCT FROM OLD.tenant_id)
EXECUTE FUNCTION public.check_profile_tenant_departure();

-- A concurrent membership change cannot pass the departure's commit check on
-- another connection while this identity is locked. Sorted locks also cover a
-- membership UPDATE that changes its principal. No authorization is granted.
CREATE FUNCTION public.lock_profile_membership_identity() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE old_id uuid; new_id uuid;
BEGIN
  IF TG_OP <> 'INSERT' THEN
    old_id := COALESCE(to_jsonb(OLD)->>'user_id', to_jsonb(OLD)->>'principal_id')::uuid;
  END IF;
  IF TG_OP <> 'DELETE' THEN
    new_id := COALESCE(to_jsonb(NEW)->>'user_id', to_jsonb(NEW)->>'principal_id')::uuid;
  END IF;
  PERFORM id FROM auth.users WHERE id IN (old_id, new_id) ORDER BY id FOR UPDATE;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER user_roles_profile_membership_lock
BEFORE INSERT OR UPDATE OR DELETE ON public.user_roles
FOR EACH ROW EXECUTE FUNCTION public.lock_profile_membership_identity();
CREATE TRIGGER access_grants_profile_membership_lock
BEFORE INSERT OR UPDATE OR DELETE ON public.access_grants
FOR EACH ROW EXECUTE FUNCTION public.lock_profile_membership_identity();
REVOKE ALL ON FUNCTION public.guard_profile_tenant_binding() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.check_profile_tenant_departure() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.lock_profile_membership_identity() FROM PUBLIC;
-- Lock separately from the STABLE admission trigger so admission sees only
-- memberships preceding the UPDATE statement, including data-modifying CTEs.
CREATE FUNCTION public.lock_profile_tenant_transition() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM id FROM auth.users WHERE id = NEW.id FOR UPDATE;
  RETURN NEW;
END;
$$;
CREATE TRIGGER profiles_tenant_binding_0_lock
BEFORE UPDATE ON public.profiles
FOR EACH ROW WHEN (NEW.tenant_id IS DISTINCT FROM OLD.tenant_id)
EXECUTE FUNCTION public.lock_profile_tenant_transition();
REVOKE ALL ON FUNCTION public.lock_profile_tenant_transition() FROM PUBLIC;
COMMIT;
