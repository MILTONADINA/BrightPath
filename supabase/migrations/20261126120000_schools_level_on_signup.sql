-- Standalone signup writes the institution level into schools.level.
--
-- The academic school-model check reads schools.level of the request's school
-- leaf (feature 62: type/level are per-leaf taxonomy data; ADR-006: one schools
-- profile per leaf). initialize_tenant_for_signup previously wrote only
-- schools.type, so every signup-created leaf had a null level. This recreates
-- the function with one trailing optional argument, p_institution_level, in the
-- closed vocabulary of apps/portal/src/lib/constants/institution-levels.ts.
-- An omitted level stays NULL (fail closed); an out-of-vocabulary level is
-- refused. The level is never derived from p_school_type.
--
-- The body is otherwise identical to 20261110124545_62_institution_model_bindings.sql,
-- and so are SECURITY DEFINER, search_path and the grants (service_role only).
-- The 7-argument signature is dropped so no caller can keep the level-less
-- overload; 7-argument calls resolve to this function through the default.
-- No table, policy or RLS change.

DROP FUNCTION IF EXISTS public.initialize_tenant_for_signup(
  uuid, text, text, text, text, text, text
);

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
