-- ============================================================================
-- USER ROLES SYSTEM - Complete Setup
-- ============================================================================
-- This migration creates a secure, multi-tenant user roles system
-- Key features:
-- - Enum-based roles for type safety
-- - Security definer functions to avoid RLS recursion
-- - Proper foreign key constraints
-- - Multi-tenant isolation

BEGIN;

-- ============================================================================
-- 1. CREATE APP_ROLE ENUM
-- ============================================================================
-- Add all possible roles to the enum if it doesn't exist

DO $$
BEGIN
  -- Check if app_role type exists
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'app_role') THEN
    CREATE TYPE public.app_role AS ENUM (
      'vendor',
      'platform_admin',
      'owner',
      'admin',
      'principal',
      'exam_officer',
      'finance',
      'hod',
      'teacher',
      'librarian',
      'student',
      'parent'
    );
    RAISE NOTICE '✓ Created app_role enum';
  ELSE
    -- Enum exists, ensure all values are present
    -- Add missing values one by one
    DECLARE
      missing_roles text[] := ARRAY['vendor', 'platform_admin', 'owner', 'admin', 'principal',
                                     'exam_officer', 'finance', 'hod', 'teacher', 'librarian',
                                     'student', 'parent'];
      role_val text;
    BEGIN
      FOREACH role_val IN ARRAY missing_roles
      LOOP
        IF NOT EXISTS (
          SELECT 1 FROM pg_enum
          WHERE enumtypid = 'public.app_role'::regtype
          AND enumlabel = role_val
        ) THEN
          EXECUTE format('ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS %L', role_val);
          RAISE NOTICE '✓ Added % to app_role enum', role_val;
        END IF;
      END LOOP;
      RAISE NOTICE '✓ app_role enum is up to date';
    END;
  END IF;
END $$;

-- ============================================================================
-- 2. DROP AND RECREATE USER_ROLES TABLE (CLEAN SLATE)
-- ============================================================================
-- Drop existing table if it exists to ensure clean structure

DROP TABLE IF EXISTS public.user_roles CASCADE;

-- Create user_roles table with correct structure
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id uuid REFERENCES public.tenants(id) ON DELETE CASCADE,
  school_id uuid REFERENCES public.schools(id) ON DELETE SET NULL,
  department_id uuid REFERENCES public.departments(id) ON DELETE SET NULL,
  role public.app_role NOT NULL,  -- CRITICAL: Use app_role enum, not text!
  created_at timestamp with time zone DEFAULT now() NOT NULL,

  -- Unique constraint: one role per user per tenant/school/department combo
  UNIQUE(user_id, tenant_id, school_id, role, department_id)
);

-- Add helpful comment
COMMENT ON TABLE public.user_roles IS 'Stores user role assignments in a multi-tenant system. Uses enum for type safety.';
COMMENT ON COLUMN public.user_roles.role IS 'User role - MUST be app_role enum type for has_role() function';

RAISE NOTICE '✓ Created user_roles table with app_role enum';

-- ============================================================================
-- 3. CREATE INDEXES FOR PERFORMANCE
-- ============================================================================

CREATE INDEX idx_user_roles_user_id ON public.user_roles(user_id);
CREATE INDEX idx_user_roles_tenant_id ON public.user_roles(tenant_id);
CREATE INDEX idx_user_roles_school_id ON public.user_roles(school_id) WHERE school_id IS NOT NULL;
CREATE INDEX idx_user_roles_department_id ON public.user_roles(department_id) WHERE department_id IS NOT NULL;
CREATE INDEX idx_user_roles_role ON public.user_roles(role);
CREATE INDEX idx_user_roles_user_role ON public.user_roles(user_id, role);

RAISE NOTICE '✓ Created indexes on user_roles';

-- ============================================================================
-- 4. CREATE SECURITY DEFINER FUNCTIONS
-- ============================================================================

-- Main role checking function (bypasses RLS to avoid recursion)
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
    AND role = _role
  );
$$;

COMMENT ON FUNCTION public.has_role IS 'Check if user has a specific role. SECURITY DEFINER to bypass RLS.';

-- Check if user has role in specific department
CREATE OR REPLACE FUNCTION public.has_role_in_department(
  _user_id uuid,
  _role text,  -- Takes text to be flexible
  _department_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
    AND role::text = _role  -- Cast enum to text for comparison
    AND department_id = _department_id
  );
$$;

COMMENT ON FUNCTION public.has_role_in_department IS 'Check if user has role in specific department. SECURITY DEFINER to bypass RLS.';

-- Get all roles for a user
CREATE OR REPLACE FUNCTION public.get_user_roles(_user_id uuid)
RETURNS TABLE(role public.app_role, tenant_id uuid, school_id uuid, department_id uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role, tenant_id, school_id, department_id
  FROM public.user_roles
  WHERE user_id = _user_id;
$$;

COMMENT ON FUNCTION public.get_user_roles IS 'Get all roles for a user. SECURITY DEFINER to bypass RLS.';

RAISE NOTICE '✓ Created security definer functions';

-- ============================================================================
-- 5. ENABLE RLS AND CREATE POLICIES
-- ============================================================================

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Policy: Users can view their own roles
CREATE POLICY "Users view own roles"
  ON public.user_roles
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- Policy: Admins can view all roles in their tenant
CREATE POLICY "Admins view tenant roles"
  ON public.user_roles
  FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id
      FROM public.profiles
      WHERE id = auth.uid()
    )
    AND public.has_role(auth.uid(), 'admin'::public.app_role)
  );

-- Policy: Admins can manage roles in their tenant
CREATE POLICY "Admins manage tenant roles"
  ON public.user_roles
  FOR ALL
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id
      FROM public.profiles
      WHERE id = auth.uid()
    )
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.has_role(auth.uid(), 'principal'::public.app_role)
      OR public.has_role(auth.uid(), 'owner'::public.app_role)
    )
  )
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id
      FROM public.profiles
      WHERE id = auth.uid()
    )
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.has_role(auth.uid(), 'principal'::public.app_role)
      OR public.has_role(auth.uid(), 'owner'::public.app_role)
    )
  );

-- Policy: Service role can do anything (for migrations and system operations)
CREATE POLICY "Service role full access"
  ON public.user_roles
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

RAISE NOTICE '✓ Created RLS policies';

-- ============================================================================
-- 6. GRANT PERMISSIONS
-- ============================================================================

GRANT SELECT ON public.user_roles TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

GRANT EXECUTE ON FUNCTION public.has_role TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_role_in_department TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_user_roles TO authenticated, service_role;

RAISE NOTICE '✓ Granted permissions';

-- ============================================================================
-- 7. BACKFILL ROLES FOR EXISTING USERS
-- ============================================================================

-- For all users with profiles but no roles, assign principal and admin
INSERT INTO public.user_roles (user_id, tenant_id, school_id, role, department_id)
SELECT
  p.id,
  p.tenant_id,
  p.school_id,
  'principal'::public.app_role,
  NULL
FROM public.profiles p
WHERE p.tenant_id IS NOT NULL
  AND p.school_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = p.id
    AND ur.role = 'principal'::public.app_role
  )
ON CONFLICT (user_id, tenant_id, school_id, role, department_id) DO NOTHING;

INSERT INTO public.user_roles (user_id, tenant_id, school_id, role, department_id)
SELECT
  p.id,
  p.tenant_id,
  p.school_id,
  'admin'::public.app_role,
  NULL
FROM public.profiles p
WHERE p.tenant_id IS NOT NULL
  AND p.school_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = p.id
    AND ur.role = 'admin'::public.app_role
  )
ON CONFLICT (user_id, tenant_id, school_id, role, department_id) DO NOTHING;

RAISE NOTICE '✓ Backfilled roles for existing users';

-- ============================================================================
-- 8. VERIFICATION
-- ============================================================================

DO $$
DECLARE
  table_exists boolean;
  role_column_type text;
  function_count integer;
  policy_count integer;
  user_count integer;
  role_count integer;
BEGIN
  -- Check table exists
  SELECT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'user_roles'
  ) INTO table_exists;

  IF NOT table_exists THEN
    RAISE EXCEPTION '❌ user_roles table was not created!';
  END IF;

  -- Check role column is app_role enum
  SELECT data_type INTO role_column_type
  FROM information_schema.columns
  WHERE table_schema = 'public'
  AND table_name = 'user_roles'
  AND column_name = 'role';

  IF role_column_type != 'USER-DEFINED' THEN
    RAISE EXCEPTION '❌ role column is not enum type! Found: %', role_column_type;
  END IF;

  -- Check functions exist
  SELECT COUNT(*) INTO function_count
  FROM pg_proc p
  JOIN pg_namespace n ON p.pronamespace = n.oid
  WHERE n.nspname = 'public'
  AND p.proname IN ('has_role', 'has_role_in_department', 'get_user_roles');

  IF function_count < 3 THEN
    RAISE EXCEPTION '❌ Not all required functions created! Found: %', function_count;
  END IF;

  -- Check RLS is enabled
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE relname = 'user_roles') THEN
    RAISE EXCEPTION '❌ RLS is not enabled on user_roles!';
  END IF;

  -- Check policies exist
  SELECT COUNT(*) INTO policy_count
  FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'user_roles';

  IF policy_count < 4 THEN
    RAISE WARNING 'Expected at least 4 policies, found: %', policy_count;
  END IF;

  -- Check data
  SELECT COUNT(DISTINCT id) INTO user_count FROM public.profiles WHERE tenant_id IS NOT NULL;
  SELECT COUNT(*) INTO role_count FROM public.user_roles;

  RAISE NOTICE '================================================';
  RAISE NOTICE '✅ USER ROLES SYSTEM SETUP COMPLETE';
  RAISE NOTICE '================================================';
  RAISE NOTICE '✓ user_roles table created with app_role enum';
  RAISE NOTICE '✓ % security definer functions created', function_count;
  RAISE NOTICE '✓ RLS enabled with % policies', policy_count;
  RAISE NOTICE '✓ Indexes created for performance';
  RAISE NOTICE '✓ Users with profiles: %', user_count;
  RAISE NOTICE '✓ Total roles assigned: %', role_count;
  RAISE NOTICE '================================================';

  -- List users and their roles
  FOR rec IN (
    SELECT
      p.email,
      p.full_name,
      array_agg(ur.role::text ORDER BY ur.role) as roles
    FROM public.profiles p
    LEFT JOIN public.user_roles ur ON ur.user_id = p.id
    WHERE p.tenant_id IS NOT NULL
    GROUP BY p.id, p.email, p.full_name
    ORDER BY p.created_at DESC
    LIMIT 5
  ) LOOP
    RAISE NOTICE '  User: % - Roles: %', rec.email, rec.roles;
  END LOOP;
END $$;

COMMIT;

