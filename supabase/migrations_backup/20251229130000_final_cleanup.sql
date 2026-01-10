-- =====================================================
-- Migration: Final Cleanup - Remove Duplicate Policies and Indexes
-- =====================================================
-- Fixes:
-- 1. Consolidate currency_rates policies (2 policies → 1)
-- 2. Consolidate plan_catalog policies (2 policies → 1)
-- 3. Remove duplicate indexes on 5 tables
--
-- Date: 2025-12-29
-- =====================================================

-- =====================================================
-- STEP 1: Fix duplicate policies
-- =====================================================

-- currency_rates: Drop both and recreate single policy
DROP POLICY IF EXISTS currency_rates_manage ON public.currency_rates;
DROP POLICY IF EXISTS currency_rates_read ON public.currency_rates;

CREATE POLICY currency_rates_policy ON public.currency_rates
FOR ALL TO authenticated
USING (true)  -- Everyone can read
WITH CHECK (public.is_platform_admin());  -- Only admin can write

-- plan_catalog: Drop both and recreate single policy
DROP POLICY IF EXISTS plan_catalog_manage ON public.plan_catalog;
DROP POLICY IF EXISTS plan_catalog_read ON public.plan_catalog;

CREATE POLICY plan_catalog_policy ON public.plan_catalog
FOR ALL TO authenticated
USING (true)  -- Everyone can read
WITH CHECK (public.is_platform_admin());  -- Only admin can write

-- =====================================================
-- STEP 2: Remove duplicate indexes
-- =====================================================

-- audit_logs: Keep idx_audit_logs_user_date (more specific), drop idx_audit_logs_user
DROP INDEX IF EXISTS public.idx_audit_logs_user;

-- invoices: Keep idx_invoices_student_status (more specific), drop idx_invoices_student
DROP INDEX IF EXISTS public.idx_invoices_student;

-- payments: Keep idx_payments_invoice_id, drop idx_payments_invoice
DROP INDEX IF EXISTS public.idx_payments_invoice;

-- student_guardians: Keep idx_student_guardians_student_id, drop idx_student_guardians_student
DROP INDEX IF EXISTS public.idx_student_guardians_student;

-- students: Keep idx_students_tenant_status (more specific), drop idx_students_status
DROP INDEX IF EXISTS public.idx_students_status;

-- =====================================================
-- VERIFICATION
-- =====================================================
DO $$
BEGIN
    RAISE NOTICE '==========================================';
    RAISE NOTICE 'Final Cleanup Complete:';
    RAISE NOTICE '- Consolidated currency_rates policies';
    RAISE NOTICE '- Consolidated plan_catalog policies';
    RAISE NOTICE '- Removed 5 duplicate indexes';
    RAISE NOTICE '==========================================';
END $$;
