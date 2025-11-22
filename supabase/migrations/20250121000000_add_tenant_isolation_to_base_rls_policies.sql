-- Migration: Add Tenant Isolation to Base RLS Policies
-- Date: 2025-01-21
-- Purpose: Fix critical security vulnerability where base RLS policies lack tenant_id checks
-- This prevents cross-tenant data access by ensuring all policies enforce tenant isolation

-- Drop and recreate policies with tenant isolation

-- Profiles: Add tenant isolation to admin view policy
DROP POLICY IF EXISTS "Admins view all profiles" ON profiles;
CREATE POLICY "Admins view all profiles" ON profiles
FOR SELECT USING (
  public.has_role(auth.uid(), 'admin')
  AND tenant_id = public.get_user_tenant(auth.uid())
);

-- Students: Add tenant isolation to staff view and manage policies
DROP POLICY IF EXISTS "Staff view students" ON students;
CREATE POLICY "Staff view students" ON students
FOR SELECT USING (
  (
    public.has_role(auth.uid(), 'teacher') OR
    public.has_role(auth.uid(), 'admin') OR
    public.has_role(auth.uid(), 'principal')
  )
  AND tenant_id = public.get_user_tenant(auth.uid())
);

DROP POLICY IF EXISTS "Staff manage students" ON students;
CREATE POLICY "Staff manage students" ON students
FOR ALL USING (
  (
    public.has_role(auth.uid(), 'admin') OR
    public.has_role(auth.uid(), 'principal')
  )
  AND tenant_id = public.get_user_tenant(auth.uid())
);

-- Grades: Add tenant isolation to teachers manage policy
-- Note: "Students view own grades" already has tenant isolation via student_id subquery
DROP POLICY IF EXISTS "Teachers manage grades" ON grades;
CREATE POLICY "Teachers manage grades" ON grades
FOR ALL USING (
  (
    public.has_role(auth.uid(), 'teacher') OR
    public.has_role(auth.uid(), 'exam_officer') OR
    public.has_role(auth.uid(), 'admin')
  )
  AND tenant_id IN (
    SELECT tenant_id FROM students WHERE id = grades.student_id
  )
  AND tenant_id = public.get_user_tenant(auth.uid())
);

-- Invoices: Add tenant isolation to finance manage policy
-- Note: "Students view own invoices" already has tenant isolation via student_id subquery
DROP POLICY IF EXISTS "Finance manages invoices" ON invoices;
CREATE POLICY "Finance manages invoices" ON invoices
FOR ALL USING (
  (
    public.has_role(auth.uid(), 'finance') OR
    public.has_role(auth.uid(), 'admin')
  )
  AND tenant_id IN (
    SELECT tenant_id FROM students WHERE id = invoices.student_id
  )
  AND tenant_id = public.get_user_tenant(auth.uid())
);

-- Payments: Add tenant isolation to finance manage policy
-- Note: "Users view own payments" already has tenant isolation via invoice_id subquery
DROP POLICY IF EXISTS "Finance manages payments" ON payments;
CREATE POLICY "Finance manages payments" ON payments
FOR ALL USING (
  (
    public.has_role(auth.uid(), 'finance') OR
    public.has_role(auth.uid(), 'admin')
  )
  AND tenant_id IN (
    SELECT s.tenant_id
    FROM invoices i
    JOIN students s ON s.id = i.student_id
    WHERE i.id = payments.invoice_id
  )
  AND tenant_id = public.get_user_tenant(auth.uid())
);

-- User Roles: Add tenant isolation to admin manage policy
-- Check if policy exists first (it may have been created in a later migration)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
    AND tablename = 'user_roles'
    AND policyname = 'Admins manage roles'
  ) THEN
    DROP POLICY IF EXISTS "Admins manage roles" ON user_roles;
    CREATE POLICY "Admins manage roles" ON user_roles
    FOR ALL USING (
      public.has_role(auth.uid(), 'admin')
      AND tenant_id IN (
        SELECT tenant_id FROM profiles WHERE id = user_roles.user_id
      )
      AND tenant_id = public.get_user_tenant(auth.uid())
    );
  END IF;
END $$;

-- Staff: Add tenant isolation to admin view and manage policies
-- Check if policies exist first
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
    AND tablename = 'staff'
    AND policyname = 'Admins view all staff'
  ) THEN
    DROP POLICY IF EXISTS "Admins view all staff" ON staff;
    CREATE POLICY "Admins view all staff" ON staff
    FOR SELECT USING (
      public.has_role(auth.uid(), 'admin')
      AND tenant_id = public.get_user_tenant(auth.uid())
    );
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
    AND tablename = 'staff'
    AND policyname = 'Admins manage staff'
  ) THEN
    DROP POLICY IF EXISTS "Admins manage staff" ON staff;
    CREATE POLICY "Admins manage staff" ON staff
    FOR ALL USING (
      public.has_role(auth.uid(), 'admin')
      AND tenant_id = public.get_user_tenant(auth.uid())
    );
  END IF;
END $$;

-- Add comment to document this security fix
COMMENT ON POLICY "Admins view all profiles" ON profiles IS
  'Security fix 2025-01-21: Added tenant isolation to prevent cross-tenant data access';

COMMENT ON POLICY "Staff view students" ON students IS
  'Security fix 2025-01-21: Added tenant isolation to prevent cross-tenant data access';

COMMENT ON POLICY "Staff manage students" ON students IS
  'Security fix 2025-01-21: Added tenant isolation to prevent cross-tenant data access';

COMMENT ON POLICY "Teachers manage grades" ON grades IS
  'Security fix 2025-01-21: Added tenant isolation to prevent cross-tenant data access';

COMMENT ON POLICY "Finance manages invoices" ON invoices IS
  'Security fix 2025-01-21: Added tenant isolation to prevent cross-tenant data access';

COMMENT ON POLICY "Finance manages payments" ON payments IS
  'Security fix 2025-01-21: Added tenant isolation to prevent cross-tenant data access';

