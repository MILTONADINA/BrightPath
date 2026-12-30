-- INV-TENANCY-027 / W2-01a R10 CTO ruling: once set, never reparented,
-- including service_role. First binding of an EXISTING tenant-less profile
-- requires a declared reason; authorization stays with the governed writer.
-- INSERT creates a new row, not a transition of an existing profile. Importers
-- must use unique INSERTs and quarantine any occupied id (including NULL tenant).
-- RLS, grants and policies on application tables are intentionally untouched.
BEGIN;
CREATE FUNCTION public.guard_profile_tenant_binding() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.tenant_id IS NOT DISTINCT FROM OLD.tenant_id THEN RETURN NEW; END IF;
  IF OLD.tenant_id IS NOT NULL THEN
    RAISE EXCEPTION 'Profile tenant is immutable' USING ERRCODE = '23514';
  END IF;
  IF COALESCE(current_setting('app.tenant_bind_reason', true), '') NOT IN
      ('invitation_accept', 'provisioning_create', 'tenant_onboarding') THEN
    RAISE EXCEPTION 'Profile tenant binding reason is required' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER profiles_tenant_binding_guard
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.guard_profile_tenant_binding();
REVOKE ALL ON FUNCTION public.guard_profile_tenant_binding() FROM PUBLIC;

-- Preserve both legitimate founder first-binding RPCs. Definitions copied from
-- their latest forward migrations; only the transaction-local reason is added.
CREATE OR REPLACE FUNCTION public.initialize_tenant_for_signup(
  p_user_id uuid,
  p_school_name text,
  p_country_code text,
  p_currency text,
  p_school_type text,
  p_full_name text,
  p_email text,
  p_institution_level text DEFAULT NULL
)
RETURNS TABLE(tenant_id uuid, organization_id uuid, message text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tenant_id uuid;
  v_org_id uuid;
  v_slug text;
BEGIN
  IF p_user_id != auth.uid() THEN
    RAISE EXCEPTION 'Cannot create tenant for another user';
  END IF;
  IF p_user_id IS NULL THEN
    RETURN QUERY SELECT NULL::uuid, NULL::uuid, 'User ID is required'::text;
    RETURN;
  END IF;
  IF p_institution_level IS NOT NULL AND p_institution_level NOT IN (
    'pre-primary', 'primary', 'junior-secondary', 'secondary',
    'tvet', 'tertiary', 'university', 'postgraduate'
  ) THEN
    RAISE EXCEPTION 'Unknown institution level'
      USING ERRCODE = '22023';
  END IF;

  v_slug := lower(regexp_replace(p_school_name, '[^a-zA-Z0-9]', '-', 'g'));
  v_slug := v_slug || '-' || substr(gen_random_uuid()::text, 1, 8);

  INSERT INTO public.tenants (
    name, type, slug, country_code, currency, status, timezone
  ) VALUES (
    p_school_name, 'school', v_slug, p_country_code, p_currency,
    'active', 'Africa/Nairobi'
  ) RETURNING id INTO v_tenant_id;

  INSERT INTO public.organizations (tenant_id, name, type, is_active)
  VALUES (v_tenant_id, p_school_name, 'school', true)
  RETURNING id INTO v_org_id;

  INSERT INTO public.schools (
    tenant_id, organization_id, name, type, level, country, is_active
  ) VALUES (
    v_tenant_id, v_org_id, p_school_name,
    COALESCE(p_school_type, 'secondary'), p_institution_level,
    p_country_code, true
  );

  -- INV-TENANCY-027: founder first binding, in this authorized signup transaction.
  PERFORM set_config('app.tenant_bind_reason', 'tenant_onboarding', true);
  INSERT INTO public.profiles (id, tenant_id, full_name, email)
  VALUES (p_user_id, v_tenant_id, p_full_name, p_email)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = EXCLUDED.tenant_id,
    full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name),
    email = COALESCE(EXCLUDED.email, public.profiles.email);

  BEGIN
    INSERT INTO public.user_roles (user_id, tenant_id, role)
    VALUES (p_user_id, v_tenant_id, 'admin');
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;

  RETURN QUERY SELECT v_tenant_id, v_org_id, 'Success'::text;
END;
$$;

REVOKE ALL ON FUNCTION public.initialize_tenant_for_signup(
  uuid, text, text, text, text, text, text, text
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_signup(
  uuid, text, text, text, text, text, text, text
) TO service_role;
-- Same fix as initialize_tenant_for_signup, for the multi-academy-trust path:
-- drop the non-existent user_roles.school_id from the insert. Without this,
-- group/MAT signup fails after creating the tenant/org/profile. Applied to prod
-- 2026-05-29.
CREATE OR REPLACE FUNCTION public.initialize_tenant_for_group_signup(p_user_id uuid, p_org_name text, p_country_code text, p_currency text, p_full_name text, p_email text)
 RETURNS TABLE(tenant_id uuid, organization_id uuid, message text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_tenant_id UUID;
  v_org_id    UUID;
  v_slug      TEXT;
BEGIN
  IF p_user_id != auth.uid() THEN
    RAISE EXCEPTION 'Cannot create tenant for another user';
  END IF;

  IF p_user_id IS NULL THEN
    RETURN QUERY SELECT NULL::UUID, NULL::UUID, 'User ID is required'::TEXT;
    RETURN;
  END IF;

  v_slug := lower(regexp_replace(p_org_name, '[^a-zA-Z0-9]', '-', 'g'));
  v_slug := v_slug || '-' || substr(gen_random_uuid()::text, 1, 8);

  INSERT INTO public.tenants (name, type, slug, country_code, currency, status, timezone)
  VALUES (p_org_name, 'group', v_slug, p_country_code, p_currency, 'active', 'Africa/Nairobi')
  RETURNING id INTO v_tenant_id;

  INSERT INTO public.organizations (tenant_id, name, type, is_active)
  VALUES (v_tenant_id, p_org_name, 'group', true)
  RETURNING id INTO v_org_id;

  -- INV-TENANCY-027: founder first binding, in this authorized signup transaction.
  PERFORM set_config('app.tenant_bind_reason', 'tenant_onboarding', true);
  INSERT INTO public.profiles (id, tenant_id, full_name, email)
  VALUES (p_user_id, v_tenant_id, p_full_name, p_email)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = EXCLUDED.tenant_id,
    full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name),
    email     = COALESCE(EXCLUDED.email,     public.profiles.email);

  BEGIN
    INSERT INTO public.user_roles (user_id, tenant_id, role)
    VALUES (p_user_id, v_tenant_id, 'owner');
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;

  RETURN QUERY SELECT v_tenant_id, v_org_id, 'Success'::TEXT;
END;
$function$;
-- Legacy owner-only helper remains callable by its existing privileged callers;
-- CREATE OR REPLACE preserves the hardened ACL (no browser/PostgREST grant).
CREATE OR REPLACE FUNCTION public.create_profile_for_signup(
  p_user_id uuid, p_tenant_id uuid, p_full_name text, p_email text
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF (SELECT auth.uid()) IS NULL OR (SELECT auth.uid()) != p_user_id THEN
    RAISE EXCEPTION 'Cannot create profile for another user';
  END IF;
  PERFORM set_config('app.tenant_bind_reason', 'tenant_onboarding', true);
  INSERT INTO public.profiles (id, tenant_id, full_name, email, status, onboarding_complete)
  VALUES (p_user_id, p_tenant_id, p_full_name, p_email, 'active', false)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = COALESCE(EXCLUDED.tenant_id, public.profiles.tenant_id),
    full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name);
END;
$$;

COMMIT;
