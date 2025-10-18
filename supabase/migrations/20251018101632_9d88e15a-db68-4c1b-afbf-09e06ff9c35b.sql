-- Platform Admin (Vendor) Role Access Fix
-- Ensure vendor role has proper system-wide access per role requirements

-- ========================================
-- 1. TENANTS TABLE - Vendors manage all tenants
-- ========================================
DROP POLICY IF EXISTS "Owners manage all tenants" ON public.tenants;
DROP POLICY IF EXISTS "Vendors manage all tenants" ON public.tenants;

-- Vendors (Platform Admins) have full access to all tenants
CREATE POLICY "Vendors manage all tenants" 
ON public.tenants 
FOR ALL 
USING (has_role(auth.uid(), 'vendor'::app_role))
WITH CHECK (has_role(auth.uid(), 'vendor'::app_role));

-- Keep owner policy for backward compatibility
CREATE POLICY "Owners manage all tenants" 
ON public.tenants 
FOR ALL 
USING (has_role(auth.uid(), 'owner'::app_role))
WITH CHECK (has_role(auth.uid(), 'owner'::app_role));

-- ========================================
-- 2. SCHOOLS TABLE - Vendors view all schools
-- ========================================
DROP POLICY IF EXISTS "Vendors view all schools" ON public.schools;

CREATE POLICY "Vendors view all schools"
ON public.schools
FOR SELECT
USING (has_role(auth.uid(), 'vendor'::app_role));

-- ========================================
-- 3. ORGANIZATIONS TABLE - Vendors manage all orgs
-- ========================================
DROP POLICY IF EXISTS "Vendors manage all organizations" ON public.organizations;

CREATE POLICY "Vendors manage all organizations"
ON public.organizations
FOR ALL
USING (has_role(auth.uid(), 'vendor'::app_role))
WITH CHECK (has_role(auth.uid(), 'vendor'::app_role));

-- ========================================
-- 4. USAGE COUNTERS - Vendors view all usage
-- ========================================
DROP POLICY IF EXISTS "Vendors view all usage" ON public.usage_counters;

CREATE POLICY "Vendors view all usage"
ON public.usage_counters
FOR SELECT
USING (has_role(auth.uid(), 'vendor'::app_role));

-- ========================================
-- 5. PROFILES - Vendors view all profiles
-- ========================================
DROP POLICY IF EXISTS "Vendors view all profiles" ON public.profiles;

CREATE POLICY "Vendors view all profiles"
ON public.profiles
FOR SELECT
USING (has_role(auth.uid(), 'vendor'::app_role));

COMMENT ON POLICY "Vendors manage all tenants" ON public.tenants 
IS 'Platform Admin (vendor) has system-wide access to manage all tenants';

COMMENT ON POLICY "Vendors view all schools" ON public.schools
IS 'Platform Admin (vendor) can view all schools for support purposes';

COMMENT ON POLICY "Vendors manage all organizations" ON public.organizations
IS 'Platform Admin (vendor) manages all organizations on the platform';

COMMENT ON POLICY "Vendors view all usage" ON public.usage_counters
IS 'Platform Admin (vendor) monitors usage across all tenants';

COMMENT ON POLICY "Vendors view all profiles" ON public.profiles
IS 'Platform Admin (vendor) can view all user profiles for support (business data only)';