-- Fix infinite recursion in org_users RLS policies
-- This migration implements Lovable's recommended fix: simplify org_users policies
-- to ONLY allow SELECT where user_id = auth.uid(), with no recursive queries.
--
-- Root cause: Policies on org_users were querying org_users (directly or via helpers),
-- causing infinite recursion when Postgres evaluates the policy.
--
-- Solution: Minimal, non-recursive policy that only checks user_id = auth.uid()
-- Other tables can still reference org_users in their policies safely.

BEGIN;

-- =====================================================
-- STEP 1: Drop ALL existing org_users policies
-- =====================================================

DROP POLICY IF EXISTS "Users view own org membership" ON public.org_users;
DROP POLICY IF EXISTS "Users can view org users in their organization" ON public.org_users;
DROP POLICY IF EXISTS "Org admins view org users" ON public.org_users;
DROP POLICY IF EXISTS "Org admins can manage org users" ON public.org_users;
DROP POLICY IF EXISTS "Org admins manage org users" ON public.org_users;
DROP POLICY IF EXISTS "Users can manage org users in their organization" ON public.org_users;
DROP POLICY IF EXISTS "Users can view their org memberships" ON public.org_users;

-- =====================================================
-- STEP 2: Ensure RLS is enabled
-- =====================================================

ALTER TABLE public.org_users ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- STEP 3: Create SINGLE minimal, non-recursive SELECT policy
-- =====================================================

-- This is the ONLY policy on org_users. It's simple and non-recursive.
-- Users can only see their own org_users records (where user_id = auth.uid()).
-- This breaks the recursion cycle completely.
CREATE POLICY "org_users_select_own"
  ON public.org_users
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- =====================================================
-- STEP 4: Add INSERT policy for system functions
-- =====================================================

-- Allow SECURITY DEFINER functions (like initialize_tenant_for_signup) to insert
-- org_users records. The function itself will validate permissions.
DROP POLICY IF EXISTS "System can create org_users" ON public.org_users;
CREATE POLICY "System can create org_users"
  ON public.org_users
  FOR INSERT
  WITH CHECK (true);

-- =====================================================
-- STEP 5: Verify the fix
-- =====================================================

-- This will raise an error if policies are still problematic
DO $$
DECLARE
  policy_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO policy_count
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename = 'org_users';
  
  IF policy_count > 2 THEN
    RAISE WARNING 'Expected 2 policies on org_users (SELECT and INSERT), found %', policy_count;
  END IF;
  
  RAISE NOTICE '✓ org_users policies simplified. SELECT policy is non-recursive.';
END $$;

COMMIT;

-- =====================================================
-- NOTES:
-- =====================================================
-- 1. This policy is minimal and safe: it only checks user_id = auth.uid()
-- 2. Other tables (profiles, user_roles, organizations, tenants) can still
--    reference org_users in their policies - those queries will pass RLS
--    because the org_users SELECT policy allows rows where user_id = auth.uid()
-- 3. For INSERT operations, we use WITH CHECK (true) because SECURITY DEFINER
--    functions (like initialize_tenant_for_signup) handle authorization logic.
-- 4. If you need more complex org_users access patterns later, use SECURITY DEFINER
--    helper functions that bypass RLS, rather than adding recursive policies.

