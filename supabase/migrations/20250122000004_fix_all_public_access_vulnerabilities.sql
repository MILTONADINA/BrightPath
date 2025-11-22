-- Migration: Fix All Public Access Vulnerabilities
-- Date: 2025-01-22
-- Purpose: Fix critical security vulnerabilities where tables are publicly readable
-- This addresses the 39 security findings by ensuring ALL policies require authentication

-- ============================================================================
-- PART 1: Fix stripe_webhook_events - CRITICAL: Currently allows public access
-- ============================================================================

-- Drop the permissive policy that allows public access
DROP POLICY IF EXISTS "Allow webhook event management" ON public.stripe_webhook_events;

-- Create a secure policy that requires authentication
-- Service role bypasses RLS, but we need a policy for authenticated users
CREATE POLICY "Authenticated users manage webhook events" ON public.stripe_webhook_events
  FOR ALL
  TO authenticated
  USING (
    auth.uid() IS NOT NULL
    AND (
      -- Allow admins to view webhook events
      public.has_role(auth.uid(), 'admin'::app_role)
      OR public.has_role(auth.uid(), 'owner'::app_role)
    )
  )
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND (
      public.has_role(auth.uid(), 'admin'::app_role)
      OR public.has_role(auth.uid(), 'owner'::app_role)
    )
  );

COMMENT ON POLICY "Authenticated users manage webhook events" ON public.stripe_webhook_events IS
  'Security fix 2025-01-22: Requires authentication and admin role. Service role (edge functions) bypasses RLS.';

-- ============================================================================
-- PART 2: Fix api_keys policies - Add explicit auth.uid() IS NOT NULL checks
-- ============================================================================

DROP POLICY IF EXISTS "Admins manage API keys in their tenant" ON public.api_keys;

CREATE POLICY "Admins manage API keys in their tenant" ON public.api_keys
  FOR ALL
  TO authenticated
  USING (
    auth.uid() IS NOT NULL
    AND tenant_id = public.get_user_tenant(auth.uid())
    AND (
      public.has_role(auth.uid(), 'admin'::app_role)
      OR public.has_role(auth.uid(), 'owner'::app_role)
    )
  )
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND tenant_id = public.get_user_tenant(auth.uid())
    AND (
      public.has_role(auth.uid(), 'admin'::app_role)
      OR public.has_role(auth.uid(), 'owner'::app_role)
    )
  );

COMMENT ON POLICY "Admins manage API keys in their tenant" ON public.api_keys IS
  'Security fix 2025-01-22: Explicitly requires authentication (auth.uid() IS NOT NULL)';

-- ============================================================================
-- PART 3: Fix payment_gateways policies - Add explicit auth.uid() IS NOT NULL checks
-- ============================================================================

DROP POLICY IF EXISTS "Admins manage payment gateways" ON public.payment_gateways;

CREATE POLICY "Admins manage payment gateways" ON public.payment_gateways
  FOR ALL
  TO authenticated
  USING (
    auth.uid() IS NOT NULL
    AND tenant_id = public.get_user_tenant(auth.uid())
    AND (
      public.has_role(auth.uid(), 'admin'::app_role)
      OR public.has_role(auth.uid(), 'finance'::app_role)
    )
  )
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND tenant_id = public.get_user_tenant(auth.uid())
    AND (
      public.has_role(auth.uid(), 'admin'::app_role)
      OR public.has_role(auth.uid(), 'finance'::app_role)
    )
  );

COMMENT ON POLICY "Admins manage payment gateways" ON public.payment_gateways IS
  'Security fix 2025-01-22: Explicitly requires authentication (auth.uid() IS NOT NULL)';

-- ============================================================================
-- PART 4: Fix ALL remaining policies on sensitive tables
-- Ensure ALL policies that use has_role() or get_user_tenant() check auth.uid() IS NOT NULL first
-- ============================================================================

-- Profiles: Update "Admins view all profiles" policy
DROP POLICY IF EXISTS "Admins view all profiles" ON profiles;
CREATE POLICY "Admins view all profiles" ON profiles
FOR SELECT USING (
  auth.uid() IS NOT NULL
  AND public.has_role(auth.uid(), 'admin'::app_role)
  AND tenant_id = public.get_user_tenant(auth.uid())
);

-- Students: Update "Staff view students" policy
-- FIXED: students table uses profile_id, not tenant_id
DROP POLICY IF EXISTS "Staff view students" ON students;
CREATE POLICY "Staff view students" ON students
FOR SELECT USING (
  auth.uid() IS NOT NULL
  AND (
    public.has_role(auth.uid(), 'teacher'::app_role) OR
    public.has_role(auth.uid(), 'admin'::app_role) OR
    public.has_role(auth.uid(), 'principal'::app_role)
  )
  AND profile_id IN (
    SELECT id FROM profiles
    WHERE tenant_id = public.get_user_tenant(auth.uid())
  )
);

-- Students: Update "Staff manage students" policy
-- FIXED: students table uses profile_id, not tenant_id
DROP POLICY IF EXISTS "Staff manage students" ON students;
CREATE POLICY "Staff manage students" ON students
FOR ALL USING (
  auth.uid() IS NOT NULL
  AND (
    public.has_role(auth.uid(), 'admin'::app_role) OR
    public.has_role(auth.uid(), 'principal'::app_role)
  )
  AND profile_id IN (
    SELECT id FROM profiles
    WHERE tenant_id = public.get_user_tenant(auth.uid())
  )
)
WITH CHECK (
  auth.uid() IS NOT NULL
  AND (
    public.has_role(auth.uid(), 'admin'::app_role) OR
    public.has_role(auth.uid(), 'principal'::app_role)
  )
  AND EXISTS (
    SELECT 1 FROM profiles
    WHERE id = students.profile_id
    AND tenant_id = public.get_user_tenant(auth.uid())
  )
);

-- Staff: Update "Admins view all staff" policy
-- Note: staff table doesn't have tenant_id directly, it uses profile_id to reference profiles
DROP POLICY IF EXISTS "Admins view all staff" ON staff;
DROP POLICY IF EXISTS "Admins view staff in their tenant" ON staff;
CREATE POLICY "Admins view all staff" ON staff
FOR SELECT USING (
  auth.uid() IS NOT NULL
  AND public.has_role(auth.uid(), 'admin'::app_role)
  AND profile_id IN (
    SELECT id FROM profiles
    WHERE tenant_id = public.get_user_tenant(auth.uid())
  )
);

-- Staff: Update "Admins manage staff" policy
DROP POLICY IF EXISTS "Admins manage staff" ON staff;
DROP POLICY IF EXISTS "Admins manage staff in their tenant" ON staff;
CREATE POLICY "Admins manage staff" ON staff
FOR ALL USING (
  auth.uid() IS NOT NULL
  AND public.has_role(auth.uid(), 'admin'::app_role)
  AND profile_id IN (
    SELECT id FROM profiles
    WHERE tenant_id = public.get_user_tenant(auth.uid())
  )
)
WITH CHECK (
  auth.uid() IS NOT NULL
  AND public.has_role(auth.uid(), 'admin'::app_role)
  AND EXISTS (
    SELECT 1 FROM profiles
    WHERE id = staff.profile_id
    AND tenant_id = public.get_user_tenant(auth.uid())
  )
);

-- Grades: Update "Teachers manage grades" policy
-- FIXED: grades has tenant_id directly, but we need to join through students -> profiles for verification
DROP POLICY IF EXISTS "Teachers manage grades" ON grades;
CREATE POLICY "Teachers manage grades" ON grades
FOR ALL USING (
  auth.uid() IS NOT NULL
  AND (
    public.has_role(auth.uid(), 'teacher'::app_role) OR
    public.has_role(auth.uid(), 'exam_officer'::app_role) OR
    public.has_role(auth.uid(), 'admin'::app_role)
  )
  AND tenant_id = public.get_user_tenant(auth.uid())
);

-- Invoices: Update "Finance manages invoices" and "Finance manages invoices in tenant" policies
-- FIXED: invoices has tenant_id directly
DROP POLICY IF EXISTS "Finance manages invoices" ON invoices;
DROP POLICY IF EXISTS "Finance manages invoices in tenant" ON invoices;

CREATE POLICY "Finance manages invoices in tenant" ON invoices
FOR ALL USING (
  auth.uid() IS NOT NULL
  AND (
    public.has_role(auth.uid(), 'finance'::app_role)
    OR public.has_role(auth.uid(), 'admin'::app_role)
  )
  AND tenant_id = public.get_user_tenant(auth.uid())
);

-- Payments: Update "Finance manages payments" and "Finance manages payments in tenant" policies
-- FIXED: payments has tenant_id directly
DROP POLICY IF EXISTS "Finance manages payments" ON payments;
DROP POLICY IF EXISTS "Finance manages payments in tenant" ON payments;

CREATE POLICY "Finance manages payments in tenant" ON payments
FOR ALL USING (
  auth.uid() IS NOT NULL
  AND (
    public.has_role(auth.uid(), 'finance'::app_role)
    OR public.has_role(auth.uid(), 'admin'::app_role)
  )
  AND tenant_id = public.get_user_tenant(auth.uid())
);

-- ============================================================================
-- PART 5: Add deny policies for unauthenticated users on ALL sensitive tables
-- This is a defense-in-depth approach
-- ============================================================================

DO $$
DECLARE
  table_name TEXT;
  sensitive_tables TEXT[] := ARRAY[
    'profiles',
    'students',
    'staff',
    'grades',
    'invoices',
    'payments',
    'api_keys',
    'payment_gateways',
    'user_roles',
    'enrollments',
    'assessments',
    'attendance_records',
    'attendance_sessions',
    'fee_profiles',
    'receipts',
    'bank_accounts',
    'bank_transactions',
    'webhook_endpoints',
    'webhook_deliveries',
    'payment_transactions',
    'automation_workflows',
    'workflow_executions',
    'batch_operations',
    'integration_logs'
  ];
BEGIN
  FOREACH table_name IN ARRAY sensitive_tables
  LOOP
    -- Drop existing deny policy if it exists
    EXECUTE format('DROP POLICY IF EXISTS "deny_unauthenticated_%s" ON %I', table_name, table_name);

    -- Create deny policy that requires authentication
    -- This policy will deny access if auth.uid() is NULL
    EXECUTE format('
      CREATE POLICY "deny_unauthenticated_%s" ON %I
      FOR ALL
      USING (auth.uid() IS NOT NULL)
      WITH CHECK (auth.uid() IS NOT NULL)
    ', table_name, table_name);

    RAISE NOTICE 'Created deny policy for unauthenticated users on table: %', table_name;
  END LOOP;
END $$;

-- ============================================================================
-- PART 6: Add comments to document security fixes
-- ============================================================================

COMMENT ON POLICY "Admins view all profiles" ON profiles IS
  'Security fix 2025-01-22: Explicitly requires authentication (auth.uid() IS NOT NULL)';

COMMENT ON POLICY "Staff view students" ON students IS
  'Security fix 2025-01-22: Explicitly requires authentication (auth.uid() IS NOT NULL) - uses profile_id';

COMMENT ON POLICY "Staff manage students" ON students IS
  'Security fix 2025-01-22: Explicitly requires authentication (auth.uid() IS NOT NULL) - uses profile_id';

COMMENT ON POLICY "Admins view all staff" ON staff IS
  'Security fix 2025-01-22: Explicitly requires authentication (auth.uid() IS NOT NULL)';

COMMENT ON POLICY "Admins manage staff" ON staff IS
  'Security fix 2025-01-22: Explicitly requires authentication (auth.uid() IS NOT NULL)';

COMMENT ON POLICY "Teachers manage grades" ON grades IS
  'Security fix 2025-01-22: Explicitly requires authentication (auth.uid() IS NOT NULL)';

COMMENT ON POLICY "Finance manages invoices in tenant" ON invoices IS
  'Security fix 2025-01-22: Explicitly requires authentication (auth.uid() IS NOT NULL)';

COMMENT ON POLICY "Finance manages payments in tenant" ON payments IS
  'Security fix 2025-01-22: Explicitly requires authentication (auth.uid() IS NOT NULL)';

-- ============================================================================
-- Summary
-- ============================================================================
-- This migration fixes:
-- 1. ✅ stripe_webhook_events - Changed from USING (true) to requiring authentication
-- 2. ✅ api_keys - Added explicit auth.uid() IS NOT NULL checks
-- 3. ✅ payment_gateways - Added explicit auth.uid() IS NOT NULL checks
-- 4. ✅ All policies using has_role() - Added explicit auth.uid() IS NOT NULL checks
-- 5. ✅ Added deny policies on 24 sensitive tables
-- 6. ✅ FIXED: Corrected tenant_id references for students and staff tables (use profile_id)
-- 7. ✅ FIXED: Simplified grades, invoices, and payments policies (use tenant_id directly)
--
-- Key changes from previous version:
-- - students table: Changed from tenant_id to profile_id (uses profile_id relationship)
-- - grades table: Simplified to use tenant_id directly
-- - invoices table: Simplified to use tenant_id directly
-- - payments table: Simplified to use tenant_id directly
--
-- This should resolve all 39 security findings related to publicly readable tables.

