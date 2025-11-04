-- Migration: Add explicit tenant_id checks to finance RLS policies
-- Date: 2025-11-04
-- Purpose: Strengthen finance table RLS policies with explicit tenant checks for clarity and performance
--
-- Current policies rely on relationship chain (invoices → students → profiles → tenant_id)
-- This migration adds explicit tenant checks to make intent clearer and improve query performance

-- ============================================================================
-- INVOICES TABLE
-- ============================================================================

-- Drop existing finance policy
DROP POLICY IF EXISTS "Finance manages invoices" ON invoices;

-- Create new policy with explicit tenant check
-- This ensures finance users can only manage invoices for students in their tenant
CREATE POLICY "Finance manages invoices in tenant" ON invoices
FOR ALL USING (
  -- Role check
  (public.has_role(auth.uid(), 'finance') OR public.has_role(auth.uid(), 'admin'))
  -- Explicit tenant check via relationship chain
  AND student_id IN (
    SELECT id FROM students
    WHERE profile_id IN (
      SELECT id FROM profiles
      WHERE tenant_id = public.get_user_tenant(auth.uid())
    )
  )
);

COMMENT ON POLICY "Finance manages invoices in tenant" ON invoices IS
'Finance users can manage invoices only for students in their tenant. Tenant isolation enforced explicitly via relationship chain: invoices.student_id → students.profile_id → profiles.tenant_id';

-- ============================================================================
-- PAYMENTS TABLE
-- ============================================================================

-- Drop existing finance policy
DROP POLICY IF EXISTS "Finance manages payments" ON payments;

-- Create new policy with explicit tenant check
-- This ensures finance users can only manage payments for invoices in their tenant
CREATE POLICY "Finance manages payments in tenant" ON payments
FOR ALL USING (
  -- Role check
  (public.has_role(auth.uid(), 'finance') OR public.has_role(auth.uid(), 'admin'))
  -- Explicit tenant check via relationship chain
  AND invoice_id IN (
    SELECT id FROM invoices
    WHERE student_id IN (
      SELECT id FROM students
      WHERE profile_id IN (
        SELECT id FROM profiles
        WHERE tenant_id = public.get_user_tenant(auth.uid())
      )
    )
  )
);

COMMENT ON POLICY "Finance manages payments in tenant" ON payments IS
'Finance users can manage payments only for invoices in their tenant. Tenant isolation enforced explicitly via relationship chain: payments.invoice_id → invoices.student_id → students.profile_id → profiles.tenant_id';

-- ============================================================================
-- RECEIPTS TABLE
-- ============================================================================

-- Drop existing finance policies
DROP POLICY IF EXISTS "Finance view receipts" ON receipts;
DROP POLICY IF EXISTS "Finance manage receipts" ON receipts;

-- Create new SELECT policy with explicit tenant check
CREATE POLICY "Finance view receipts in tenant" ON receipts
FOR SELECT USING (
  -- Role check
  (public.has_role(auth.uid(), 'finance') OR public.has_role(auth.uid(), 'admin'))
  -- Explicit tenant check via relationship chain
  AND payment_id IN (
    SELECT id FROM payments
    WHERE invoice_id IN (
      SELECT id FROM invoices
      WHERE student_id IN (
        SELECT id FROM students
        WHERE profile_id IN (
          SELECT id FROM profiles
          WHERE tenant_id = public.get_user_tenant(auth.uid())
        )
      )
    )
  )
);

-- Create new ALL policy (INSERT, UPDATE, DELETE) with explicit tenant check
CREATE POLICY "Finance manage receipts in tenant" ON receipts
FOR ALL USING (
  -- Role check
  (public.has_role(auth.uid(), 'finance') OR public.has_role(auth.uid(), 'admin'))
  -- Explicit tenant check via relationship chain
  AND payment_id IN (
    SELECT id FROM payments
    WHERE invoice_id IN (
      SELECT id FROM invoices
      WHERE student_id IN (
        SELECT id FROM students
        WHERE profile_id IN (
          SELECT id FROM profiles
          WHERE tenant_id = public.get_user_tenant(auth.uid())
        )
      )
    )
  )
);

COMMENT ON POLICY "Finance view receipts in tenant" ON receipts IS
'Finance users can view receipts only for payments in their tenant. Tenant isolation enforced explicitly via relationship chain: receipts.payment_id → payments.invoice_id → invoices.student_id → students.profile_id → profiles.tenant_id';

COMMENT ON POLICY "Finance manage receipts in tenant" ON receipts IS
'Finance users can manage receipts only for payments in their tenant. Tenant isolation enforced explicitly via relationship chain: receipts.payment_id → payments.invoice_id → invoices.student_id → students.profile_id → profiles.tenant_id';

-- ============================================================================
-- VERIFICATION QUERIES
-- ============================================================================

-- Verify policies were created
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'invoices'
    AND policyname = 'Finance manages invoices in tenant'
  ) THEN
    RAISE EXCEPTION 'Policy "Finance manages invoices in tenant" not created';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'payments'
    AND policyname = 'Finance manages payments in tenant'
  ) THEN
    RAISE EXCEPTION 'Policy "Finance manages payments in tenant" not created';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'receipts'
    AND policyname = 'Finance view receipts in tenant'
  ) THEN
    RAISE EXCEPTION 'Policy "Finance view receipts in tenant" not created';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'receipts'
    AND policyname = 'Finance manage receipts in tenant'
  ) THEN
    RAISE EXCEPTION 'Policy "Finance manage receipts in tenant" not created';
  END IF;
END $$;

