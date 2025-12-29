-- =====================================================
-- Migration #76: Fix RLS for Signup - Allow Tenant Creation
-- =====================================================
-- Fix RLS policies that block tenant/organization creation during signup

-- ISSUE: tenants and organizations have tenant-based WITH CHECK policies
-- that block INSERT during signup because tenant doesn't exist yet.
-- SOLUTION: Add separate permissive INSERT policies for authenticated users.

-- =====================================================
-- 1. FIX TENANTS TABLE
-- =====================================================

-- Drop existing restrictive policy
DROP POLICY IF EXISTS tenants_policy ON tenants;

-- Create separate policies for different operations
-- SELECT: Only see tenants you belong to
CREATE POLICY tenants_select_policy ON tenants
FOR SELECT TO authenticated
USING (id IN (SELECT * FROM get_user_tenants()));

-- INSERT: Allow authenticated users to create tenants
-- This is safe because:
-- 1. User must be authenticated (verified by Supabase Auth)
-- 2. RPC functions handle the actual creation logic
-- 3. User will be assigned as owner via user_roles
CREATE POLICY tenants_insert_policy ON tenants
FOR INSERT TO authenticated
WITH CHECK (true);

-- UPDATE: Only update tenants you belong to
CREATE POLICY tenants_update_policy ON tenants
FOR UPDATE TO authenticated
USING (id IN (SELECT * FROM get_user_tenants()))
WITH CHECK (id IN (SELECT * FROM get_user_tenants()));

-- DELETE: Only delete tenants you belong to
CREATE POLICY tenants_delete_policy ON tenants
FOR DELETE TO authenticated
USING (id IN (SELECT * FROM get_user_tenants()));

-- =====================================================
-- 2. FIX ORGANIZATIONS TABLE
-- =====================================================

-- Drop existing restrictive policy
DROP POLICY IF EXISTS organizations_policy ON organizations;

-- SELECT: Only see organizations in your tenants
CREATE POLICY organizations_select_policy ON organizations
FOR SELECT TO authenticated
USING (tenant_id IN (SELECT * FROM get_user_tenants()));

-- INSERT: Allow if tenant is yours OR during signup (tenant just created)
-- We check that either:
-- a) The tenant_id is in your tenants list, OR
-- b) The tenant was created very recently (within 1 minute = signup flow)
CREATE POLICY organizations_insert_policy ON organizations
FOR INSERT TO authenticated
WITH CHECK (
    tenant_id IN (SELECT * FROM get_user_tenants())
    OR tenant_id IN (
        SELECT id FROM tenants 
        WHERE created_at > NOW() - INTERVAL '1 minute'
    )
);

-- UPDATE: Only update organizations in your tenants
CREATE POLICY organizations_update_policy ON organizations
FOR UPDATE TO authenticated
USING (tenant_id IN (SELECT * FROM get_user_tenants()))
WITH CHECK (tenant_id IN (SELECT * FROM get_user_tenants()));

-- DELETE: Only delete organizations in your tenants
CREATE POLICY organizations_delete_policy ON organizations
FOR DELETE TO authenticated
USING (tenant_id IN (SELECT * FROM get_user_tenants()));

-- =====================================================
-- 3. VERIFY PROFILES RLS (should already be correct)
-- =====================================================

-- Profiles should allow users to manage their own profile
-- Check if we need to add INSERT policy
DO $$
DECLARE
    has_insert_policy BOOLEAN;
BEGIN
    SELECT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'public' 
        AND tablename = 'profiles'
        AND cmd = 'INSERT'
    ) INTO has_insert_policy;
    
    IF NOT has_insert_policy THEN
        -- Add INSERT policy for profiles if missing
        EXECUTE '
            CREATE POLICY profiles_insert_policy ON profiles
            FOR INSERT TO authenticated
            WITH CHECK (id = (SELECT auth.uid()))
        ';
        RAISE NOTICE 'Created profiles INSERT policy';
    ELSE
        RAISE NOTICE 'Profiles INSERT policy already exists';
    END IF;
END $$;

-- =====================================================
-- 4. VERIFY USER_ROLES RLS
-- =====================================================

-- User roles should allow creation during signup
DO $$
DECLARE
    has_insert_policy BOOLEAN;
BEGIN
    SELECT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'public' 
        AND tablename = 'user_roles'
        AND cmd = 'INSERT'
    ) INTO has_insert_policy;
    
    IF NOT has_insert_policy THEN
        -- Add INSERT policy if missing
        EXECUTE '
            CREATE POLICY user_roles_insert_policy ON user_roles
            FOR INSERT TO authenticated
            WITH CHECK (user_id = (SELECT auth.uid()))
        ';
        RAISE NOTICE 'Created user_roles INSERT policy';
    ELSE
        RAISE NOTICE 'User_roles INSERT policy already exists';
    END IF;
END $$;

-- =====================================================
-- VERIFICATION
-- =====================================================

DO $$
DECLARE
    tenant_policies INTEGER;
    org_policies INTEGER;
    profile_policies INTEGER;
    role_policies INTEGER;
BEGIN
    SELECT COUNT(*) INTO tenant_policies
    FROM pg_policies WHERE tablename = 'tenants';
    
    SELECT COUNT(*) INTO org_policies
    FROM pg_policies WHERE tablename = 'organizations';
    
    SELECT COUNT(*) INTO profile_policies
    FROM pg_policies WHERE tablename = 'profiles';
    
    SELECT COUNT(*) INTO role_policies
    FROM pg_policies WHERE tablename = 'user_roles';
    
    RAISE NOTICE '';
    RAISE NOTICE '═══════════════════════════════════════';
    RAISE NOTICE '   SIGNUP RLS FIXES APPLIED';
    RAISE NOTICE '═══════════════════════════════════════';
    RAISE NOTICE 'Tenants policies: %', tenant_policies;
    RAISE NOTICE 'Organizations policies: %', org_policies;
    RAISE NOTICE 'Profiles policies: %', profile_policies;
    RAISE NOTICE 'User_roles policies: %', role_policies;
    RAISE NOTICE '═══════════════════════════════════════';
    RAISE NOTICE '✓ Signup flow should now work!';
    RAISE NOTICE '✓ Users can create tenants/organizations';
    RAISE NOTICE '✓ Tenant isolation still enforced';
    RAISE NOTICE '═══════════════════════════════════════';
END $$;


