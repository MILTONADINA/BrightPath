-- Migration: Comprehensive RLS Policies
-- Purpose: Enable RLS and add tenant-scoped policies for all core tables
-- This migration adds proper multi-tenant security to the application

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

-- Get current user's tenant ID
CREATE OR REPLACE FUNCTION public.get_user_tenant_id()
RETURNS UUID AS $$
  SELECT tenant_id FROM public.users WHERE id = (SELECT auth.uid());
$$ LANGUAGE SQL SECURITY DEFINER SET search_path = '';

-- Check if user is platform admin
CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = (SELECT auth.uid())
    AND ur.role IN ('platform_admin', 'super_admin')
  );
$$ LANGUAGE SQL SECURITY DEFINER SET search_path = '';

-- Check if user is org admin
CREATE OR REPLACE FUNCTION public.is_org_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = (SELECT auth.uid())
    AND ur.role IN ('admin', 'owner', 'principal', 'org_admin')
  );
$$ LANGUAGE SQL SECURITY DEFINER SET search_path = '';

-- ============================================================================
-- CORE TABLES - Enable RLS and Add Policies
-- ============================================================================

-- PROFILES
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY profiles_select ON public.profiles FOR SELECT USING (
  id = (SELECT auth.uid()) 
  OR public.is_platform_admin()
  OR tenant_id = public.get_user_tenant_id()
);

CREATE POLICY profiles_update ON public.profiles FOR UPDATE USING (
  id = (SELECT auth.uid()) OR public.is_platform_admin()
) WITH CHECK (
  id = (SELECT auth.uid()) OR public.is_platform_admin()
);

-- TENANTS (read-only for tenant members, full for platform admins)
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenants_select ON public.tenants FOR SELECT USING (
  id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY tenants_insert ON public.tenants FOR INSERT WITH CHECK (
  public.is_platform_admin()
);

CREATE POLICY tenants_update ON public.tenants FOR UPDATE USING (
  public.is_platform_admin()
) WITH CHECK (public.is_platform_admin());

CREATE POLICY tenants_delete ON public.tenants FOR DELETE USING (
  public.is_platform_admin()
);

-- ORGANIZATIONS
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;

CREATE POLICY organizations_select ON public.organizations FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY organizations_insert ON public.organizations FOR INSERT WITH CHECK (
  tenant_id = public.get_user_tenant_id() AND public.is_org_admin()
);

CREATE POLICY organizations_update ON public.organizations FOR UPDATE USING (
  tenant_id = public.get_user_tenant_id() AND public.is_org_admin()
) WITH CHECK (tenant_id = public.get_user_tenant_id() AND public.is_org_admin());

CREATE POLICY organizations_delete ON public.organizations FOR DELETE USING (
  public.is_platform_admin()
);

-- STUDENTS
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;

CREATE POLICY students_select ON public.students FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY students_insert ON public.students FOR INSERT WITH CHECK (
  tenant_id = public.get_user_tenant_id() AND public.is_org_admin()
);

CREATE POLICY students_update ON public.students FOR UPDATE USING (
  tenant_id = public.get_user_tenant_id()
) WITH CHECK (tenant_id = public.get_user_tenant_id());

CREATE POLICY students_delete ON public.students FOR DELETE USING (
  tenant_id = public.get_user_tenant_id() AND public.is_org_admin()
);

-- STAFF
ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;

CREATE POLICY staff_select ON public.staff FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY staff_insert ON public.staff FOR INSERT WITH CHECK (
  tenant_id = public.get_user_tenant_id() AND public.is_org_admin()
);

CREATE POLICY staff_update ON public.staff FOR UPDATE USING (
  tenant_id = public.get_user_tenant_id() AND public.is_org_admin()
) WITH CHECK (tenant_id = public.get_user_tenant_id() AND public.is_org_admin());

CREATE POLICY staff_delete ON public.staff FOR DELETE USING (
  tenant_id = public.get_user_tenant_id() AND public.is_org_admin()
);

-- USER_ROLES
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY user_roles_select ON public.user_roles FOR SELECT USING (
  user_id = (SELECT auth.uid())
  OR tenant_id = public.get_user_tenant_id()
  OR public.is_platform_admin()
);

CREATE POLICY user_roles_insert ON public.user_roles FOR INSERT WITH CHECK (
  (tenant_id = public.get_user_tenant_id() AND public.is_org_admin())
  OR public.is_platform_admin()
);

CREATE POLICY user_roles_update ON public.user_roles FOR UPDATE USING (
  (tenant_id = public.get_user_tenant_id() AND public.is_org_admin())
  OR public.is_platform_admin()
) WITH CHECK (
  (tenant_id = public.get_user_tenant_id() AND public.is_org_admin())
  OR public.is_platform_admin()
);

CREATE POLICY user_roles_delete ON public.user_roles FOR DELETE USING (
  (tenant_id = public.get_user_tenant_id() AND public.is_org_admin())
  OR public.is_platform_admin()
);

-- ============================================================================
-- ACADEMIC TABLES
-- ============================================================================

-- ACADEMIC_YEARS
ALTER TABLE public.academic_years ENABLE ROW LEVEL SECURITY;

CREATE POLICY academic_years_select ON public.academic_years FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY academic_years_modify ON public.academic_years FOR ALL USING (
  tenant_id = public.get_user_tenant_id() AND public.is_org_admin()
);

-- TERMS
ALTER TABLE public.terms ENABLE ROW LEVEL SECURITY;

CREATE POLICY terms_select ON public.terms FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY terms_modify ON public.terms FOR ALL USING (
  tenant_id = public.get_user_tenant_id() AND public.is_org_admin()
);

-- CLASSES
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;

CREATE POLICY classes_select ON public.classes FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY classes_modify ON public.classes FOR ALL USING (
  tenant_id = public.get_user_tenant_id() AND public.is_org_admin()
);

-- COURSES
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;

CREATE POLICY courses_select ON public.courses FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY courses_modify ON public.courses FOR ALL USING (
  tenant_id = public.get_user_tenant_id() AND public.is_org_admin()
);

-- SUBJECTS
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;

CREATE POLICY subjects_select ON public.subjects FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY subjects_modify ON public.subjects FOR ALL USING (
  tenant_id = public.get_user_tenant_id() AND public.is_org_admin()
);

-- ASSESSMENTS
ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;

CREATE POLICY assessments_select ON public.assessments FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY assessments_modify ON public.assessments FOR ALL USING (
  tenant_id = public.get_user_tenant_id()
);

-- GRADES
ALTER TABLE public.grades ENABLE ROW LEVEL SECURITY;

CREATE POLICY grades_select ON public.grades FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY grades_modify ON public.grades FOR ALL USING (
  tenant_id = public.get_user_tenant_id()
);

-- ATTENDANCE
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;

CREATE POLICY attendance_select ON public.attendance FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY attendance_modify ON public.attendance FOR ALL USING (
  tenant_id = public.get_user_tenant_id()
);

-- ============================================================================
-- FINANCE TABLES
-- ============================================================================

-- INVOICES
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;

CREATE POLICY invoices_select ON public.invoices FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY invoices_modify ON public.invoices FOR ALL USING (
  tenant_id = public.get_user_tenant_id() AND public.is_org_admin()
);

-- PAYMENTS
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY payments_select ON public.payments FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY payments_modify ON public.payments FOR ALL USING (
  tenant_id = public.get_user_tenant_id() AND public.is_org_admin()
);

-- FEE_STRUCTURES
ALTER TABLE public.fee_structures ENABLE ROW LEVEL SECURITY;

CREATE POLICY fee_structures_select ON public.fee_structures FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY fee_structures_modify ON public.fee_structures FOR ALL USING (
  tenant_id = public.get_user_tenant_id() AND public.is_org_admin()
);

-- ============================================================================
-- COMMUNICATION TABLES
-- ============================================================================

-- MESSAGES
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY messages_select ON public.messages FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY messages_modify ON public.messages FOR ALL USING (
  tenant_id = public.get_user_tenant_id()
);

-- NOTIFICATIONS
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY notifications_select ON public.notifications FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY notifications_modify ON public.notifications FOR ALL USING (
  tenant_id = public.get_user_tenant_id()
);

-- ============================================================================
-- AUDIT & ADMIN TABLES
-- ============================================================================

-- AUDIT_LOGS
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY audit_logs_select ON public.audit_logs FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() AND public.is_org_admin()
);

CREATE POLICY audit_logs_insert ON public.audit_logs FOR INSERT WITH CHECK (
  tenant_id = public.get_user_tenant_id()
);

-- ============================================================================
-- GENERIC TENANT-SCOPED TABLES
-- Using DO block to enable RLS on remaining tables with tenant_id column
-- ============================================================================

DO $$
DECLARE
  tbl RECORD;
BEGIN
  FOR tbl IN 
    SELECT tablename FROM pg_tables 
    WHERE schemaname = 'public' 
    AND tablename NOT IN (
      'profiles', 'tenants', 'organizations', 'students', 'staff', 'user_roles',
      'academic_years', 'terms', 'classes', 'courses', 'subjects', 
      'assessments', 'grades', 'attendance',
      'invoices', 'payments', 'fee_structures',
      'messages', 'notifications', 'audit_logs',
      'contract_overrides', 'policy_templates'
    )
  LOOP
    BEGIN
      -- Check if table has tenant_id column
      IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = tbl.tablename 
        AND column_name = 'tenant_id'
      ) THEN
        -- Enable RLS
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl.tablename);
        
        -- Drop existing policies if any
        EXECUTE format('DROP POLICY IF EXISTS %I_tenant_select ON public.%I', tbl.tablename, tbl.tablename);
        EXECUTE format('DROP POLICY IF EXISTS %I_tenant_modify ON public.%I', tbl.tablename, tbl.tablename);
        
        -- Create tenant isolation policies
        EXECUTE format(
          'CREATE POLICY %I_tenant_select ON public.%I FOR SELECT USING (
            tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
          )', 
          tbl.tablename, tbl.tablename
        );
        
        EXECUTE format(
          'CREATE POLICY %I_tenant_modify ON public.%I FOR ALL USING (
            tenant_id = public.get_user_tenant_id()
          )', 
          tbl.tablename, tbl.tablename
        );
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Could not add RLS to table %: %', tbl.tablename, SQLERRM;
    END;
  END LOOP;
END $$;
