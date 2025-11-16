-- Fix infinite recursion in RLS policies for org_users
-- This migration fixes the issue introduced in 20251116053729 where policies
-- directly query org_users from within org_users policies, causing infinite recursion.
--
-- Solution: Use SECURITY DEFINER helper functions to bypass RLS when checking
-- organization membership, breaking the recursion cycle.

-- =====================================================
-- STEP 1: Drop all problematic policies
-- =====================================================

DO $$ 
BEGIN
  -- Drop org_users policies (all versions that might exist)
  DROP POLICY IF EXISTS "Users can view org users in their organization" ON public.org_users;
  DROP POLICY IF EXISTS "Users can manage org users in their organization" ON public.org_users;
  DROP POLICY IF EXISTS "Org admins view org users" ON public.org_users;
  DROP POLICY IF EXISTS "Org admins manage org users" ON public.org_users;
  DROP POLICY IF EXISTS "Users view own org membership" ON public.org_users;
  
  -- Drop dependent policies that query org_users directly
  DROP POLICY IF EXISTS "Users can view their organization" ON public.organizations;
  DROP POLICY IF EXISTS "Org owners and admins can manage organizations" ON public.organizations;
  DROP POLICY IF EXISTS "Org admins view own org" ON public.organizations;
  DROP POLICY IF EXISTS "Users can view their tenant" ON public.tenants;
  DROP POLICY IF EXISTS "Org users can manage tenants" ON public.tenants;
  DROP POLICY IF EXISTS "Users can view schools in their tenant" ON public.schools;
  DROP POLICY IF EXISTS "Users can manage schools" ON public.schools;
  DROP POLICY IF EXISTS "Users can view profiles in their tenant" ON public.profiles;
  DROP POLICY IF EXISTS "Users can manage profiles in their tenant" ON public.profiles;
  DROP POLICY IF EXISTS "Users can view roles in their tenant" ON public.user_roles;
  DROP POLICY IF EXISTS "Users can manage user roles in their tenant" ON public.user_roles;
  
  -- Drop plan_instances and subscription policies that query org_users directly
  DROP POLICY IF EXISTS "Org admins view own plans" ON public.plan_instances;
  DROP POLICY IF EXISTS "Org billing views invoices" ON public.subscription_invoices;
  DROP POLICY IF EXISTS "Org billing views line items" ON public.subscription_line_items;
END $$;

-- =====================================================
-- STEP 2: Create SECURITY DEFINER helper functions
-- =====================================================

-- Get user's organization IDs without triggering RLS recursion
-- This function bypasses RLS because it's SECURITY DEFINER
CREATE OR REPLACE FUNCTION public.get_user_organizations(p_user_id uuid)
RETURNS TABLE(organization_id uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT organization_id 
  FROM public.org_users
  WHERE user_id = p_user_id;
$$;

-- Check if user is a member of an organization (any role)
CREATE OR REPLACE FUNCTION public.is_org_member(p_user_id uuid, p_org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.org_users
    WHERE user_id = p_user_id
      AND organization_id = p_org_id
  );
$$;

-- Check if user is org admin (reuse existing function if it exists, otherwise create)
CREATE OR REPLACE FUNCTION public.is_org_admin(p_user_id uuid, p_org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.org_users
    WHERE user_id = p_user_id
      AND organization_id = p_org_id
      AND role = 'org_admin'::org_role
  );
$$;

-- Check if user has org_billing role for an organization
CREATE OR REPLACE FUNCTION public.is_org_billing(p_user_id uuid, p_org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.org_users
    WHERE user_id = p_user_id
      AND organization_id = p_org_id
      AND role = 'org_billing'::org_role
  );
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.get_user_organizations(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_org_member(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_org_admin(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_org_billing(uuid, uuid) TO authenticated;

-- =====================================================
-- STEP 3: Recreate org_users policies using helper functions
-- =====================================================

-- Users can view their own org membership
CREATE POLICY "Users view own org membership"
  ON public.org_users FOR SELECT
  USING (user_id = auth.uid());

-- Users can view org users in organizations they belong to
CREATE POLICY "Users can view org users in their organization"
  ON public.org_users FOR SELECT
  USING (
    organization_id IN (SELECT public.get_user_organizations(auth.uid()))
    OR user_id = auth.uid()
    OR public.has_role(auth.uid(), 'vendor'::app_role)
  );

-- Org admins can manage org users in their organizations
CREATE POLICY "Org admins can manage org users"
  ON public.org_users FOR ALL
  USING (
    public.is_org_admin(auth.uid(), organization_id)
    OR public.has_role(auth.uid(), 'vendor'::app_role)
  );

-- =====================================================
-- STEP 4: Recreate dependent policies using helper functions
-- =====================================================

-- Organizations policies
-- Recreate "Org admins view own org" for backward compatibility
CREATE POLICY "Org admins view own org"
  ON public.organizations FOR SELECT
  USING (
    id IN (SELECT public.get_user_organizations(auth.uid()))
    OR id IN (
      SELECT organization_id FROM public.tenants 
      WHERE id = public.get_user_tenant(auth.uid())
    )
  );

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

-- Tenants policies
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

-- Schools policies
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

-- Profiles policies (keep existing "Users can view their own profile" and "Users can update their own profile")
-- Only update the tenant-based policies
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

-- User roles policies (keep existing "Users can view their own roles")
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

-- Plan instances policies
CREATE POLICY "Org admins view own plans"
  ON public.plan_instances FOR SELECT
  USING (
    organization_id IN (SELECT public.get_user_organizations(auth.uid()))
    OR tenant_id = public.get_user_tenant(auth.uid())
    OR public.has_role(auth.uid(), 'vendor'::app_role)
  );

-- Subscription invoices policies
-- Note: This checks for org_billing role specifically, not just any org membership
CREATE POLICY "Org billing views invoices"
  ON public.subscription_invoices FOR SELECT
  USING (
    public.is_org_billing(auth.uid(), organization_id)
    OR public.has_role(auth.uid(), 'vendor'::app_role)
  );

CREATE POLICY "Org billing views line items"
  ON public.subscription_line_items FOR SELECT
  USING (
    invoice_id IN (
      SELECT id FROM public.subscription_invoices
      WHERE public.is_org_billing(auth.uid(), organization_id)
    )
    OR public.has_role(auth.uid(), 'vendor'::app_role)
  );

-- =====================================================
-- STEP 5: Add indexes for performance (if they don't exist)
-- =====================================================

CREATE INDEX IF NOT EXISTS idx_org_users_user_id ON public.org_users(user_id);
CREATE INDEX IF NOT EXISTS idx_org_users_organization_id ON public.org_users(organization_id);
CREATE INDEX IF NOT EXISTS idx_org_users_user_org ON public.org_users(user_id, organization_id);

-- =====================================================
-- STEP 6: Verify the fix
-- =====================================================

-- This will raise an error if the functions don't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc 
    WHERE proname = 'get_user_organizations' 
    AND pronamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')
  ) THEN
    RAISE EXCEPTION 'get_user_organizations function was not created';
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc 
    WHERE proname = 'is_org_member' 
    AND pronamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')
  ) THEN
    RAISE EXCEPTION 'is_org_member function was not created';
  END IF;
END $$;

