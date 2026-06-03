-- Migration: Guard initialize_tenant_for_signup and initialize_tenant_for_group_signup
-- Security: Without this check a malicious authenticated user could supply any p_user_id
--           and create a tenant bound to a victim's account (privilege escalation via signup RPC).
-- Fix: Verify p_user_id == auth.uid() at the top of both SECURITY DEFINER functions.
-- Date: 2026-03-24

BEGIN;

-- ─── initialize_tenant_for_signup ────────────────────────────────────────────

DROP FUNCTION IF EXISTS public.initialize_tenant_for_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.initialize_tenant_for_signup(
  p_user_id      UUID,
  p_school_name  TEXT,
  p_country_code TEXT,
  p_currency     TEXT,
  p_school_type  TEXT,
  p_full_name    TEXT,
  p_email        TEXT
)
RETURNS TABLE(tenant_id UUID, organization_id UUID, message TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tenant_id UUID;
  v_org_id    UUID;
  v_slug      TEXT;
BEGIN
  -- Callers must be acting on their own behalf.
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
    INSERT INTO public.user_roles (user_id, tenant_id, school_id, role)
    VALUES (p_user_id, v_tenant_id, NULL, 'admin');
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;

  RETURN QUERY SELECT v_tenant_id, v_org_id, 'Success'::TEXT;
END;
$$;

GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;

-- ─── initialize_tenant_for_group_signup ──────────────────────────────────────

DROP FUNCTION IF EXISTS public.initialize_tenant_for_group_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.initialize_tenant_for_group_signup(
  p_user_id      UUID,
  p_org_name     TEXT,
  p_country_code TEXT,
  p_currency     TEXT,
  p_full_name    TEXT,
  p_email        TEXT
)
RETURNS TABLE(tenant_id UUID, organization_id UUID, message TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tenant_id UUID;
  v_org_id    UUID;
  v_slug      TEXT;
BEGIN
  -- Callers must be acting on their own behalf.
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

  INSERT INTO public.profiles (id, tenant_id, full_name, email)
  VALUES (p_user_id, v_tenant_id, p_full_name, p_email)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = EXCLUDED.tenant_id,
    full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name),
    email     = COALESCE(EXCLUDED.email,     public.profiles.email);

  BEGIN
    INSERT INTO public.user_roles (user_id, tenant_id, school_id, role)
    VALUES (p_user_id, v_tenant_id, NULL, 'owner');
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;

  RETURN QUERY SELECT v_tenant_id, v_org_id, 'Success'::TEXT;
END;
$$;

GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_group_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_group_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;

COMMIT;
