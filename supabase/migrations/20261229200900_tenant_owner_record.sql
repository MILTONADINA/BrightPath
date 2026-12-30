-- Feature 30 FR-074 / FR-075: who owns a tenant. The authority source admits a
-- TENANT_OWNER capability only for the person this record names (FR-090).
--   * one live record per tenant;
--   * backend only: RLS on, a deny-all policy, nothing for anon/authenticated,
--     SELECT and INSERT for service_role, so nothing changes or ends a record
--     until an ownership transfer is specified;
--   * no backfill: a tenant that signed up before this migration has no record
--     and no role label gives it one.
-- Scope classes (scripts/check-migration-review.mjs):
--   tenant_owner_records  TENANT  owner: school sign-up and invitation acceptance; read by the backend authority source
-- Restore path: additive. To roll back, drop the table in a new migration; every
--   owner capability then refuses.
BEGIN;

CREATE TABLE public.tenant_owner_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL
    CONSTRAINT tenant_owner_records_tenant_id_fkey
    REFERENCES public.tenants (id) ON DELETE CASCADE,
  owner_person_id uuid NOT NULL,
  source text NOT NULL
    CONSTRAINT tenant_owner_records_source_check
    CHECK (source IN ('SELF_SIGNUP', 'PROVISIONING_INVITATION')),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  CONSTRAINT tenant_owner_records_end_check
    CHECK (ended_at IS NULL OR ended_at >= recorded_at)
);
CREATE INDEX idx_tenant_owner_records_tenant
  ON public.tenant_owner_records (tenant_id);
CREATE UNIQUE INDEX tenant_owner_records_one_live
  ON public.tenant_owner_records (tenant_id)
  WHERE ended_at IS NULL;

ALTER TABLE public.tenant_owner_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_owner_records_deny_direct
  ON public.tenant_owner_records
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.tenant_owner_records
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.tenant_owner_records TO service_role;

-- FR-075: sign-up writes the founder's record in the tenant's own transaction.
-- Both functions are restated from 20261208010000_profile_tenant_binding_guard
-- with ONE insert added; a later redefinition MUST keep that insert.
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

  -- Feature 30 FR-075: the founder is the owner of record.
  INSERT INTO public.tenant_owner_records (tenant_id, owner_person_id, source)
  VALUES (v_tenant_id, p_user_id, 'SELF_SIGNUP');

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

  -- Feature 30 FR-075: the founder is the owner of record.
  INSERT INTO public.tenant_owner_records (tenant_id, owner_person_id, source)
  VALUES (v_tenant_id, p_user_id, 'SELF_SIGNUP');

  BEGIN
    INSERT INTO public.user_roles (user_id, tenant_id, role)
    VALUES (p_user_id, v_tenant_id, 'owner');
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;

  RETURN QUERY SELECT v_tenant_id, v_org_id, 'Success'::TEXT;
END;
$function$;

COMMIT;
