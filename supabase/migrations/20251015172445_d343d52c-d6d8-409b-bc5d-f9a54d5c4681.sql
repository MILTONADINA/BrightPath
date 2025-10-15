-- Fix initialize_tenant_for_signup to avoid ambiguous column references
CREATE OR REPLACE FUNCTION public.initialize_tenant_for_signup(
  p_school_name text,
  p_country_code text,
  p_currency text,
  p_school_type text,
  p_full_name text,
  p_email text
)
RETURNS TABLE(tenant_id uuid, school_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_organization_id uuid;
  v_tenant_id uuid;
  v_school_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Idempotency: if profile already exists, return linked tenant/school
  IF EXISTS (SELECT 1 FROM public.profiles pr WHERE pr.id = v_user_id) THEN
    SELECT pr.tenant_id, pr.school_id
    INTO v_tenant_id, v_school_id
    FROM public.profiles pr
    WHERE pr.id = v_user_id;

    RETURN QUERY SELECT v_tenant_id, v_school_id;
    RETURN;
  END IF;

  -- Create organization first
  INSERT INTO public.organizations (name, currency)
  VALUES (p_school_name, p_currency)
  RETURNING organizations.id INTO v_organization_id;

  -- Create tenant with organization_id
  INSERT INTO public.tenants (
    name,
    organization_id,
    country_code,
    currency,
    institution_level
  )
  VALUES (
    p_school_name,
    v_organization_id,
    p_country_code,
    p_currency,
    p_school_type::institution_level
  )
  RETURNING tenants.id INTO v_tenant_id;

  -- Link user to organization with a valid org_role
  INSERT INTO public.org_users (organization_id, user_id, role)
  VALUES (v_organization_id, v_user_id, 'org_admin'::org_role);

  -- Create school
  INSERT INTO public.schools (tenant_id, name, type)
  VALUES (v_tenant_id, p_school_name, p_school_type)
  RETURNING schools.id INTO v_school_id;

  -- Create profile
  INSERT INTO public.profiles (id, tenant_id, school_id, full_name, email)
  VALUES (v_user_id, v_tenant_id, v_school_id, p_full_name, p_email);

  -- Assign both owner and admin roles WITH tenant_id populated (fixes NOT NULL violation)
  INSERT INTO public.user_roles (user_id, tenant_id, school_id, role)
  VALUES 
    (v_user_id, v_tenant_id, v_school_id, 'owner'::app_role),
    (v_user_id, v_tenant_id, v_school_id, 'admin'::app_role);

  RETURN QUERY SELECT v_tenant_id, v_school_id;
END;
$$;