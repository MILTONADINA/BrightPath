-- Fix RLS policies that still query org_users directly
-- Replace with helper functions to avoid recursion issues
-- This migration fixes policies created in 20251116053729_587ad21b-5bd1-461f-8d03-86ff971838ea.sql

-- Drop existing policies that query org_users directly
DO $$
BEGIN
  -- Organizations
  DROP POLICY IF EXISTS "Users can view their organization" ON public.organizations;
  DROP POLICY IF EXISTS "Org owners and admins can manage organizations" ON public.organizations;

  -- Tenants
  DROP POLICY IF EXISTS "Users can view their tenant" ON public.tenants;
  DROP POLICY IF EXISTS "Org users can manage tenants" ON public.tenants;

  -- Schools
  DROP POLICY IF EXISTS "Users can view schools in their tenant" ON public.schools;
  DROP POLICY IF EXISTS "Users can manage schools" ON public.schools;

  -- Profiles
  DROP POLICY IF EXISTS "Users can view profiles in their tenant" ON public.profiles;
  DROP POLICY IF EXISTS "Users can manage profiles in their tenant" ON public.profiles;

  -- Org users
  DROP POLICY IF EXISTS "Users can view org users in their organization" ON public.org_users;
  DROP POLICY IF EXISTS "Users can manage org users in their organization" ON public.org_users;

  -- User roles
  DROP POLICY IF EXISTS "Users can view roles in their tenant" ON public.user_roles;
  DROP POLICY IF EXISTS "Users can manage user roles in their tenant" ON public.user_roles;
END $$;

-- Ensure helper functions exist (they should from previous migrations, but ensure they're present)
-- get_user_organizations function should already exist from 20250119000000_fix_org_users_infinite_recursion.sql
-- get_user_tenant function should already exist from earlier migrations

-- Organizations policies - use get_user_organizations helper
CREATE POLICY "Users can view their organization"
  ON public.organizations FOR SELECT
  USING (
    id IN (SELECT public.get_user_organizations(auth.uid()))
    OR id IN (
      SELECT organization_id FROM public.tenants
      WHERE id = public.get_user_tenant(auth.uid())
    )
  );

CREATE POLICY "Org owners and admins can manage organizations"
  ON public.organizations FOR ALL
  USING (
    id IN (SELECT public.get_user_organizations(auth.uid()))
    OR public.has_role(auth.uid(), 'vendor'::app_role)
  );

-- Tenants policies - use get_user_organizations helper
CREATE POLICY "Users can view their tenant"
  ON public.tenants FOR SELECT
  USING (
    organization_id IN (SELECT public.get_user_organizations(auth.uid()))
    OR id = public.get_user_tenant(auth.uid())
  );

CREATE POLICY "Org users can manage tenants"
  ON public.tenants FOR ALL
  USING (
    organization_id IN (SELECT public.get_user_organizations(auth.uid()))
    OR public.has_role(auth.uid(), 'vendor'::app_role)
  );

-- Schools policies - use get_user_organizations helper
CREATE POLICY "Users can view schools in their tenant"
  ON public.schools FOR SELECT
  USING (
    tenant_id IN (
      SELECT id FROM public.tenants
      WHERE organization_id IN (SELECT public.get_user_organizations(auth.uid()))
    )
    OR tenant_id = public.get_user_tenant(auth.uid())
  );

CREATE POLICY "Users can manage schools"
  ON public.schools FOR ALL
  USING (
    tenant_id IN (
      SELECT id FROM public.tenants
      WHERE organization_id IN (SELECT public.get_user_organizations(auth.uid()))
    )
    OR public.has_role(auth.uid(), 'vendor'::app_role)
  );

-- Profiles policies - use get_user_organizations helper
-- Note: "Users can view their own profile" and "Users can update their own profile" should already exist
CREATE POLICY "Users can view profiles in their tenant"
  ON public.profiles FOR SELECT
  USING (
    id = auth.uid()
    OR tenant_id IN (
      SELECT id FROM public.tenants
      WHERE organization_id IN (SELECT public.get_user_organizations(auth.uid()))
    )
    OR tenant_id = public.get_user_tenant(auth.uid())
  );

CREATE POLICY "Users can manage profiles in their tenant"
  ON public.profiles FOR ALL
  USING (
    tenant_id IN (
      SELECT id FROM public.tenants
      WHERE organization_id IN (SELECT public.get_user_organizations(auth.uid()))
    )
    OR public.has_role(auth.uid(), 'vendor'::app_role)
  );

-- Org users policies - use get_user_organizations helper
CREATE POLICY "Users can view org users in their organization"
  ON public.org_users FOR SELECT
  USING (
    organization_id IN (SELECT public.get_user_organizations(auth.uid()))
    OR user_id = auth.uid()
    OR public.has_role(auth.uid(), 'vendor'::app_role)
  );

CREATE POLICY "Users can manage org users in their organization"
  ON public.org_users FOR ALL
  USING (
    public.is_org_admin(auth.uid(), organization_id)
    OR public.has_role(auth.uid(), 'vendor'::app_role)
  );

-- User roles policies - use get_user_organizations helper
CREATE POLICY "Users can view roles in their tenant"
  ON public.user_roles FOR SELECT
  USING (
    user_id = auth.uid()
    OR tenant_id IN (
      SELECT id FROM public.tenants
      WHERE organization_id IN (SELECT public.get_user_organizations(auth.uid()))
    )
    OR tenant_id = public.get_user_tenant(auth.uid())
  );

CREATE POLICY "Users can manage user roles in their tenant"
  ON public.user_roles FOR ALL
  USING (
    tenant_id IN (
      SELECT id FROM public.tenants
      WHERE organization_id IN (SELECT public.get_user_organizations(auth.uid()))
    )
    OR public.has_role(auth.uid(), 'vendor'::app_role)
  );

