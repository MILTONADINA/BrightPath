-- Phase 8.1: Fix blocking issues for adding users/data

-- 1. Add 'partial' to invoice_status enum
ALTER TYPE invoice_status ADD VALUE IF NOT EXISTS 'partial';

-- 2. Create verify_receipt_uniqueness RPC (correct table name)
CREATE OR REPLACE FUNCTION public.verify_receipt_uniqueness(p_receipt_number text)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT NOT EXISTS (
    SELECT 1 FROM receipts WHERE receipt_number = p_receipt_number
  );
$$;

-- 3. Create invoice with items RPC (transactional)
CREATE OR REPLACE FUNCTION public.create_invoice_with_items(
  p_student_id uuid,
  p_term_id uuid,
  p_due_date date,
  p_notes text,
  p_items jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_invoice_id uuid;
  v_total_amount numeric := 0;
  v_invoice_number text;
  v_item jsonb;
  v_tenant_id uuid;
  v_school_id uuid;
BEGIN
  -- Get tenant/school from student
  SELECT p.tenant_id, p.school_id INTO v_tenant_id, v_school_id
  FROM students s
  JOIN profiles p ON p.id = s.profile_id
  WHERE s.id = p_student_id;

  IF v_tenant_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Student not found');
  END IF;

  -- Calculate total
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_total_amount := v_total_amount + (v_item->>'amount')::numeric;
  END LOOP;

  -- Generate invoice number
  v_invoice_number := 'INV-' || to_char(CURRENT_DATE, 'YYYYMMDD') || '-' || 
                      LPAD((SELECT COUNT(*) + 1 FROM invoices WHERE tenant_id = v_tenant_id)::text, 4, '0');

  -- Create invoice
  INSERT INTO invoices (
    tenant_id,
    school_id,
    student_id,
    term_id,
    invoice_number,
    total_amount,
    paid_amount,
    due_date,
    notes,
    status
  ) VALUES (
    v_tenant_id,
    v_school_id,
    p_student_id,
    p_term_id,
    v_invoice_number,
    v_total_amount,
    0,
    p_due_date,
    p_notes,
    'pending'::invoice_status
  ) RETURNING id INTO v_invoice_id;

  -- Create invoice items
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    INSERT INTO invoice_items (
      invoice_id,
      description,
      amount,
      fee_profile_id
    ) VALUES (
      v_invoice_id,
      v_item->>'description',
      (v_item->>'amount')::numeric,
      NULLIF(v_item->>'fee_profile_id', '')::uuid
    );
  END LOOP;

  RETURN jsonb_build_object(
    'success', true,
    'invoice_id', v_invoice_id,
    'invoice_number', v_invoice_number
  );
END;
$$;

-- 4. Add 'vendor' and 'platform_admin' to app_role enum
ALTER TYPE app_role ADD VALUE IF NOT EXISTS 'vendor';
ALTER TYPE app_role ADD VALUE IF NOT EXISTS 'platform_admin';