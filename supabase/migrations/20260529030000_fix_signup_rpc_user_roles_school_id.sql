-- Fix: initialize_tenant_for_signup inserted into user_roles.school_id, a column
-- that no longer exists (user_roles uses organization_id now). school_id was
-- always NULL there, so the fix is to drop it from the column list. Without this,
-- school-admin signup fails ("column school_id does not exist") after creating
-- the tenant/org/profile. Applied to prod 2026-05-29.
CREATE OR REPLACE FUNCTION public.initialize_tenant_for_signup(p_user_id uuid, p_school_name text, p_country_code text, p_currency text, p_school_type text, p_full_name text, p_email text)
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

  v_slug := lower(regexp_replace(p_school_name, '[^a-zA-Z0-9]', '-', 'g'));
  v_slug := v_slug || '-' || substr(gen_random_uuid()::text, 1, 8);

  INSERT INTO public.tenants (name, type, slug, country_code, currency, status, timezone)
  VALUES (p_school_name, 'school', v_slug, p_country_code, p_currency, 'active', 'Africa/Nairobi')
  RETURNING id INTO v_tenant_id;

  INSERT INTO public.organizations (tenant_id, name, type, is_active)
  VALUES (v_tenant_id, p_school_name, COALESCE(p_school_type, 'secondary'), true)
  RETURNING id INTO v_org_id;

  INSERT INTO public.profiles (id, tenant_id, full_name, email)
  VALUES (p_user_id, v_tenant_id, p_full_name, p_email)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = EXCLUDED.tenant_id,
    full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name),
    email     = COALESCE(EXCLUDED.email,     public.profiles.email);

  BEGIN
    INSERT INTO public.user_roles (user_id, tenant_id, role)
    VALUES (p_user_id, v_tenant_id, 'admin');
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;

  RETURN QUERY SELECT v_tenant_id, v_org_id, 'Success'::TEXT;
END;
$function$;
