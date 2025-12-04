-- Migration: Fix Payment Atomicity and Add Database Constraints
-- Created: 2025-01-20
-- Purpose: Fix critical P0 issues - payment race conditions and data integrity

-- ============================================================================
-- 1. ADD DATABASE CONSTRAINTS FOR DATA INTEGRITY
-- ============================================================================

-- Add constraint to prevent overpayment
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'invoices_paid_amount_check') THEN
    ALTER TABLE invoices ADD CONSTRAINT invoices_paid_amount_check
    CHECK (paid_amount >= 0 AND paid_amount <= total_amount);
  END IF;
END $$;

-- Add unique constraint on admission_number per tenant
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'students_admission_number_tenant_unique') THEN
    ALTER TABLE students ADD CONSTRAINT students_admission_number_tenant_unique
    UNIQUE (admission_number, tenant_id);
  END IF;
END $$;

-- Add constraint to ensure grade scores are valid
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'grades_score_check') THEN
    ALTER TABLE grades ADD CONSTRAINT grades_score_check
    CHECK (score >= 0);
  END IF;
END $$;

-- Add constraint to ensure payment amounts are positive
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payments_amount_check') THEN
    ALTER TABLE payments ADD CONSTRAINT payments_amount_check
    CHECK (amount > 0);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'subscription_payments_amount_check') THEN
    ALTER TABLE subscription_payments ADD CONSTRAINT subscription_payments_amount_check
    CHECK (amount > 0);
  END IF;
END $$;

-- ============================================================================
-- 2. CREATE ATOMIC PAYMENT PROCESSING FUNCTION
-- ============================================================================

-- Function to atomically record payment and update invoice
CREATE OR REPLACE FUNCTION record_payment_atomic(
  p_invoice_id UUID,
  p_amount NUMERIC,
  p_payment_method TEXT,
  p_payment_reference TEXT,
  p_transaction_id TEXT DEFAULT NULL,
  p_phone_number TEXT DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL,
  p_tenant_id UUID DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
  v_invoice RECORD;
  v_payment_id UUID;
  v_new_paid_amount NUMERIC;
  v_new_status TEXT;
  v_existing_payment RECORD;
BEGIN
  -- Get tenant_id from auth if not provided
  IF p_tenant_id IS NULL THEN
    SELECT tenant_id INTO p_tenant_id
    FROM profiles
    WHERE id = auth.uid()
    LIMIT 1;
  END IF;

  IF p_tenant_id IS NULL THEN
    RAISE EXCEPTION 'Tenant ID required';
  END IF;

  -- Check idempotency if key provided
  IF p_idempotency_key IS NOT NULL THEN
    SELECT * INTO v_existing_payment
    FROM payments
    WHERE idempotency_key = p_idempotency_key
      AND tenant_id = p_tenant_id
    LIMIT 1;

    IF v_existing_payment IS NOT NULL THEN
      -- Return existing payment
      RETURN json_build_object(
        'success', true,
        'payment_id', v_existing_payment.id,
        'message', 'Payment already processed',
        'idempotent', true
      );
    END IF;
  END IF;

  -- Lock invoice row for update (prevents concurrent modifications)
  SELECT * INTO v_invoice
  FROM invoices
  WHERE id = p_invoice_id
    AND tenant_id = p_tenant_id
  FOR UPDATE;

  IF v_invoice IS NULL THEN
    RAISE EXCEPTION 'Invoice not found or access denied';
  END IF;

  -- Validate payment amount
  IF p_amount <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be positive';
  END IF;

  IF p_amount > (v_invoice.total_amount - COALESCE(v_invoice.paid_amount, 0)) THEN
    RAISE EXCEPTION 'Payment amount exceeds remaining balance';
  END IF;

  -- Calculate new paid amount and status
  v_new_paid_amount := COALESCE(v_invoice.paid_amount, 0) + p_amount;
  v_new_status := CASE
    WHEN v_new_paid_amount >= v_invoice.total_amount THEN 'paid'
    ELSE 'pending'
  END;

  -- Insert payment record
  INSERT INTO payments (
    invoice_id,
    tenant_id,
    amount,
    method,
    payment_reference,
    transaction_id,
    phone_number,
    idempotency_key,
    status,
    paid_at
  )
  VALUES (
    p_invoice_id,
    p_tenant_id,
    p_amount,
    p_payment_method,
    p_payment_reference,
    p_transaction_id,
    p_phone_number,
    p_idempotency_key,
    'completed',
    NOW()
  )
  RETURNING id INTO v_payment_id;

  -- Atomically update invoice (single statement prevents race conditions)
  UPDATE invoices
  SET
    paid_amount = v_new_paid_amount,
    status = v_new_status,
    updated_at = NOW()
  WHERE id = p_invoice_id
    AND tenant_id = p_tenant_id;

  -- Return success
  RETURN json_build_object(
    'success', true,
    'payment_id', v_payment_id,
    'new_paid_amount', v_new_paid_amount,
    'new_status', v_new_status,
    'idempotent', false
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION record_payment_atomic TO authenticated;

-- ============================================================================
-- 3. CREATE ATOMIC QUOTA INCREMENT FUNCTION
-- ============================================================================

-- Function to atomically check and increment quota
CREATE OR REPLACE FUNCTION check_and_increment_quota_atomic(
  p_tenant_id UUID,
  p_counter_key TEXT,
  p_increment INTEGER DEFAULT 1
)
RETURNS JSON AS $$
DECLARE
  v_current_count INTEGER;
  v_limit_value INTEGER;
  v_new_count INTEGER;
  v_allowed BOOLEAN;
BEGIN
  -- Lock usage counter row for update
  SELECT count_value INTO v_current_count
  FROM usage_counters
  WHERE tenant_id = p_tenant_id
    AND counter_key = p_counter_key
  FOR UPDATE;

  -- Default to 0 if no counter exists
  v_current_count := COALESCE(v_current_count, 0);

  -- Get limit from plan entitlements
  SELECT limit_value INTO v_limit_value
  FROM tenant_entitlements
  WHERE tenant_id = p_tenant_id
    AND feature_key = p_counter_key
    AND is_enabled = true
  LIMIT 1;

  -- Check if increment would exceed limit
  IF v_limit_value IS NULL THEN
    -- Unlimited
    v_allowed := true;
    v_new_count := v_current_count + p_increment;
  ELSE
    v_new_count := v_current_count + p_increment;
    v_allowed := v_new_count <= v_limit_value;
  END IF;

  IF NOT v_allowed THEN
    RETURN json_build_object(
      'allowed', false,
      'current', v_current_count,
      'limit', v_limit_value,
      'reason', format('Quota limit reached. Current: %s, Limit: %s', v_current_count, v_limit_value)
    );
  END IF;

  -- Atomically increment counter
  INSERT INTO usage_counters (tenant_id, counter_key, count_value, reset_period, last_reset_at)
  VALUES (p_tenant_id, p_counter_key, v_new_count, 'monthly', NOW())
  ON CONFLICT (tenant_id, counter_key)
  DO UPDATE SET
    count_value = usage_counters.count_value + p_increment,
    updated_at = NOW()
  RETURNING count_value INTO v_new_count;

  RETURN json_build_object(
    'allowed', true,
    'current', v_new_count,
    'limit', v_limit_value,
    'unlimited', v_limit_value IS NULL
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION check_and_increment_quota_atomic TO authenticated;

-- ============================================================================
-- 4. ADD IDEMPOTENCY KEY COLUMN TO PAYMENTS
-- ============================================================================

-- Add idempotency_key column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_name = 'payments' AND column_name = 'idempotency_key') THEN
    ALTER TABLE payments ADD COLUMN idempotency_key TEXT;
  END IF;
END $$;

-- Add index for idempotency lookups
CREATE INDEX IF NOT EXISTS idx_payments_idempotency_key
ON payments(tenant_id, idempotency_key)
WHERE idempotency_key IS NOT NULL;

-- Add unique constraint on idempotency_key per tenant
CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_idempotency_unique
ON payments(tenant_id, idempotency_key)
WHERE idempotency_key IS NOT NULL;

-- ============================================================================
-- COMMENTS
-- ============================================================================

COMMENT ON FUNCTION record_payment_atomic IS 'Atomically records payment and updates invoice balance, preventing race conditions';
COMMENT ON FUNCTION check_and_increment_quota_atomic IS 'Atomically checks quota and increments counter, preventing race conditions';
COMMENT ON CONSTRAINT invoices_paid_amount_check ON invoices IS 'Ensures paid_amount never exceeds total_amount';
COMMENT ON CONSTRAINT students_admission_number_tenant_unique ON students IS 'Ensures admission numbers are unique per tenant';

