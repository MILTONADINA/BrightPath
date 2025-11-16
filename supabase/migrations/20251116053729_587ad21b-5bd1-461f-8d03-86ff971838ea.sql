-- Drop existing policies if they exist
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
  DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
  DROP POLICY IF EXISTS "Users can view profiles in their tenant" ON public.profiles;
  DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
  DROP POLICY IF EXISTS "Users can manage profiles in their tenant" ON public.profiles;
  
  -- Org users
  DROP POLICY IF EXISTS "Users can view org users in their organization" ON public.org_users;
  DROP POLICY IF EXISTS "Users can manage org users in their organization" ON public.org_users;
  
  -- User roles
  DROP POLICY IF EXISTS "Users can view their own roles" ON public.user_roles;
  DROP POLICY IF EXISTS "Users can view roles in their tenant" ON public.user_roles;
  DROP POLICY IF EXISTS "Users can manage user roles in their tenant" ON public.user_roles;
END $$;

-- Organizations policies
CREATE POLICY "Users can view their organization"
  ON public.organizations FOR SELECT
  USING (
    id IN (
      SELECT organization_id FROM public.org_users WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Org owners and admins can manage organizations"
  ON public.organizations FOR ALL
  USING (
    id IN (
      SELECT organization_id FROM public.org_users 
      WHERE user_id = auth.uid()
    )
  );

-- Tenants policies
CREATE POLICY "Users can view their tenant"
  ON public.tenants FOR SELECT
  USING (
    organization_id IN (
      SELECT organization_id FROM public.org_users WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Org users can manage tenants"
  ON public.tenants FOR ALL
  USING (
    organization_id IN (
      SELECT organization_id FROM public.org_users WHERE user_id = auth.uid()
    )
  );

-- Schools policies
CREATE POLICY "Users can view schools in their tenant"
  ON public.schools FOR SELECT
  USING (
    tenant_id IN (
      SELECT id FROM public.tenants WHERE organization_id IN (
        SELECT organization_id FROM public.org_users WHERE user_id = auth.uid()
      )
    )
  );

CREATE POLICY "Users can manage schools"
  ON public.schools FOR ALL
  USING (
    tenant_id IN (
      SELECT id FROM public.tenants WHERE organization_id IN (
        SELECT organization_id FROM public.org_users WHERE user_id = auth.uid()
      )
    )
  );

-- Profiles policies
CREATE POLICY "Users can view their own profile"
  ON public.profiles FOR SELECT
  USING (id = auth.uid());

CREATE POLICY "Users can view profiles in their tenant"
  ON public.profiles FOR SELECT
  USING (
    tenant_id IN (
      SELECT id FROM public.tenants WHERE organization_id IN (
        SELECT organization_id FROM public.org_users WHERE user_id = auth.uid()
      )
    )
  );

CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid());

CREATE POLICY "Users can manage profiles in their tenant"
  ON public.profiles FOR ALL
  USING (
    tenant_id IN (
      SELECT id FROM public.tenants WHERE organization_id IN (
        SELECT organization_id FROM public.org_users WHERE user_id = auth.uid()
      )
    )
  );

-- Org users policies
CREATE POLICY "Users can view org users in their organization"
  ON public.org_users FOR SELECT
  USING (
    organization_id IN (
      SELECT organization_id FROM public.org_users WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can manage org users in their organization"
  ON public.org_users FOR ALL
  USING (
    organization_id IN (
      SELECT organization_id FROM public.org_users WHERE user_id = auth.uid()
    )
  );

-- User roles policies
CREATE POLICY "Users can view their own roles"
  ON public.user_roles FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Users can view roles in their tenant"
  ON public.user_roles FOR SELECT
  USING (
    tenant_id IN (
      SELECT id FROM public.tenants WHERE organization_id IN (
        SELECT organization_id FROM public.org_users WHERE user_id = auth.uid()
      )
    )
  );

CREATE POLICY "Users can manage user roles in their tenant"
  ON public.user_roles FOR ALL
  USING (
    tenant_id IN (
      SELECT id FROM public.tenants WHERE organization_id IN (
        SELECT organization_id FROM public.org_users WHERE user_id = auth.uid()
      )
    )
  );