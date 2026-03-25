-- Migration: Fix Remaining Database Linter Warnings
-- Date: 2026-02-28
-- Purpose:
-- 1. function_search_path_mutable: Secure search_path on set_updated_at function
-- 2. duplicate_index: Remove manually created indexes that overlap with Prisma-managed ones
-- 3. multiple_permissive_policies: Combine fragmented RLS policies into consolidated ones using OR

-- ============================================================================
-- 1. SECURE FUNCTION SEARCH PATH
-- ============================================================================
ALTER FUNCTION public.set_updated_at() SET search_path = '';

-- ============================================================================
-- 2. REMOVE DUPLICATE INDEXES & CONSTRAINTS
-- ============================================================================
DROP INDEX IF EXISTS public.idx_attendance_records_class_date;
DROP INDEX IF EXISTS public.idx_audit_logs_tenant_created;
DROP INDEX IF EXISTS public.idx_grades_student_term;
DROP INDEX IF EXISTS public.idx_invoices_tenant_status_due;

-- Remove duplicate unique constraints added manually that Prisma already enforces
ALTER TABLE IF EXISTS public.invoices DROP CONSTRAINT IF EXISTS uq_invoices_tenant_invoice_number;
ALTER TABLE IF EXISTS public.students DROP CONSTRAINT IF EXISTS uq_students_tenant_admission_number;

-- ============================================================================
-- 3. CONSOLIDATE MULTIPLE PERMISSIVE POLICIES
-- ============================================================================

-- A. PLAN INSTANCES
DROP POLICY IF EXISTS plan_instances_admin_delete ON public.plan_instances;
DROP POLICY IF EXISTS plan_instances_tenant_delete ON public.plan_instances;
DROP POLICY IF EXISTS plan_instances_admin_insert ON public.plan_instances;
DROP POLICY IF EXISTS plan_instances_tenant_insert ON public.plan_instances;
DROP POLICY IF EXISTS plan_instances_admin_select ON public.plan_instances;
DROP POLICY IF EXISTS plan_instances_tenant_select ON public.plan_instances;
DROP POLICY IF EXISTS plan_instances_select ON public.plan_instances;
DROP POLICY IF EXISTS plan_instances_admin_update ON public.plan_instances;
DROP POLICY IF EXISTS plan_instances_tenant_update ON public.plan_instances;

CREATE POLICY plan_instances_delete ON public.plan_instances FOR DELETE 
USING (public.is_platform_admin() OR tenant_id = public.get_user_tenant_id());

CREATE POLICY plan_instances_insert ON public.plan_instances FOR INSERT 
WITH CHECK (public.is_platform_admin() OR tenant_id = public.get_user_tenant_id());

CREATE POLICY plan_instances_select ON public.plan_instances FOR SELECT 
USING (public.is_platform_admin() OR tenant_id = public.get_user_tenant_id());

CREATE POLICY plan_instances_update ON public.plan_instances FOR UPDATE 
USING (public.is_platform_admin() OR tenant_id = public.get_user_tenant_id()) 
WITH CHECK (public.is_platform_admin() OR tenant_id = public.get_user_tenant_id());

-- B. TENANT SUBSCRIPTION
DROP POLICY IF EXISTS "Users can manage own tenant subscription" ON public.tenant_subscription;
DROP POLICY IF EXISTS "Users can view own tenant subscription" ON public.tenant_subscription;
DROP POLICY IF EXISTS tenant_subscription_admin_delete ON public.tenant_subscription;
DROP POLICY IF EXISTS tenant_subscription_tenant_delete ON public.tenant_subscription;
DROP POLICY IF EXISTS tenant_subscription_admin_insert ON public.tenant_subscription;
DROP POLICY IF EXISTS tenant_subscription_tenant_insert ON public.tenant_subscription;
DROP POLICY IF EXISTS tenant_subscription_admin_select ON public.tenant_subscription;
DROP POLICY IF EXISTS tenant_subscription_tenant_select ON public.tenant_subscription;
DROP POLICY IF EXISTS tenant_subscription_select ON public.tenant_subscription;
DROP POLICY IF EXISTS tenant_subscription_admin_update ON public.tenant_subscription;
DROP POLICY IF EXISTS tenant_subscription_tenant_update ON public.tenant_subscription;

CREATE POLICY tenant_subscription_delete ON public.tenant_subscription FOR DELETE 
USING (public.is_platform_admin() OR tenant_id = public.get_user_tenant_id());

CREATE POLICY tenant_subscription_insert ON public.tenant_subscription FOR INSERT 
WITH CHECK (public.is_platform_admin() OR tenant_id = public.get_user_tenant_id());

CREATE POLICY tenant_subscription_select ON public.tenant_subscription FOR SELECT 
USING (public.is_platform_admin() OR tenant_id = public.get_user_tenant_id());

CREATE POLICY tenant_subscription_update ON public.tenant_subscription FOR UPDATE 
USING (public.is_platform_admin() OR tenant_id = public.get_user_tenant_id()) 
WITH CHECK (public.is_platform_admin() OR tenant_id = public.get_user_tenant_id());

-- C. TENANTS
DROP POLICY IF EXISTS tenants_admin_delete ON public.tenants;
DROP POLICY IF EXISTS tenants_delete ON public.tenants;
DROP POLICY IF EXISTS tenants_admin_insert ON public.tenants;
DROP POLICY IF EXISTS tenants_insert ON public.tenants;
DROP POLICY IF EXISTS tenants_admin_select ON public.tenants;
DROP POLICY IF EXISTS tenants_select ON public.tenants;
DROP POLICY IF EXISTS tenants_admin_update ON public.tenants;
DROP POLICY IF EXISTS tenants_update ON public.tenants;

CREATE POLICY tenants_delete ON public.tenants FOR DELETE 
USING (public.is_platform_admin());

CREATE POLICY tenants_insert ON public.tenants FOR INSERT 
WITH CHECK (public.is_platform_admin());

CREATE POLICY tenants_select ON public.tenants FOR SELECT 
USING (public.is_platform_admin() OR id = public.get_user_tenant_id());

CREATE POLICY tenants_update ON public.tenants FOR UPDATE 
USING (public.is_platform_admin()) 
WITH CHECK (public.is_platform_admin());
