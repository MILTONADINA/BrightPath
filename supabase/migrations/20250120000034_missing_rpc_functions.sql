-- BrightPath / SchoolHub Africa - Missing RPC Functions
-- Creates RPC functions called from frontend hooks
-- Created: 2025-01-20

-- ============================================================================
-- RESOURCE MANAGEMENT FUNCTIONS
-- ============================================================================

-- Increment resource downloads counter
CREATE OR REPLACE FUNCTION increment_resource_downloads(
  p_resource_id UUID
)
RETURNS JSON AS $$
DECLARE
  v_tenant_id UUID;
BEGIN
  -- Get tenant_id from resource
  SELECT tenant_id INTO v_tenant_id
  FROM shared_resources
  WHERE id = p_resource_id;

  IF v_tenant_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Resource not found');
  END IF;

  -- Check tenant access
  IF v_tenant_id NOT IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()) THEN
    RETURN json_build_object('success', false, 'error', 'Access denied');
  END IF;

  -- Increment download count
  UPDATE shared_resources
  SET download_count = COALESCE(download_count, 0) + 1,
      updated_at = NOW()
  WHERE id = p_resource_id;

  RETURN json_build_object('success', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- SESSION MANAGEMENT FUNCTIONS
-- ============================================================================

-- Revoke a specific user session
CREATE OR REPLACE FUNCTION revoke_user_session(
  p_session_id UUID,
  p_reason TEXT DEFAULT 'User requested'
)
RETURNS JSON AS $$
DECLARE
  v_user_id UUID;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'User must be authenticated');
  END IF;

  -- Update session status
  UPDATE user_sessions
  SET is_active = false,
      revoked_at = NOW(),
      revoke_reason = p_reason
  WHERE id = p_session_id
    AND user_id = v_user_id;

  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Session not found or access denied');
  END IF;

  RETURN json_build_object('success', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Revoke all other sessions (keep current one)
CREATE OR REPLACE FUNCTION revoke_all_other_sessions(
  p_current_session_token TEXT
)
RETURNS JSON AS $$
DECLARE
  v_user_id UUID;
  v_count INTEGER;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'User must be authenticated');
  END IF;

  -- Revoke all sessions except current
  UPDATE user_sessions
  SET is_active = false,
      revoked_at = NOW(),
      revoke_reason = 'User requested - all other sessions'
  WHERE user_id = v_user_id
    AND session_token != p_current_session_token
    AND is_active = true;

  GET DIAGNOSTICS v_count = ROW_COUNT;

  RETURN json_build_object('success', true, 'revoked_count', v_count);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- ROLE HIERARCHY FUNCTIONS
-- ============================================================================

-- Get user's maximum role level
CREATE OR REPLACE FUNCTION get_user_role_level(
  p_user_id UUID,
  p_school_id UUID
)
RETURNS INTEGER AS $$
DECLARE
  v_max_level INTEGER := 0;
BEGIN
  SELECT COALESCE(MAX(COALESCE(rh.role_level, 0)), 0) INTO v_max_level
  FROM user_roles ur
  LEFT JOIN role_hierarchy rh ON ur.role = rh.role
  WHERE ur.user_id = p_user_id
    AND ur.school_id = p_school_id;

  RETURN v_max_level;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- OFFLINE PACKS FUNCTIONS
-- ============================================================================

-- Increment pack downloads counter
CREATE OR REPLACE FUNCTION increment_pack_downloads(
  p_pack_id UUID
)
RETURNS JSON AS $$
DECLARE
  v_tenant_id UUID;
BEGIN
  -- Get tenant_id from pack
  SELECT tenant_id INTO v_tenant_id
  FROM offline_packs
  WHERE id = p_pack_id;

  IF v_tenant_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Pack not found');
  END IF;

  -- Check tenant access
  IF v_tenant_id NOT IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()) THEN
    RETURN json_build_object('success', false, 'error', 'Access denied');
  END IF;

  -- Increment download count
  UPDATE offline_packs
  SET download_count = COALESCE(download_count, 0) + 1,
      updated_at = NOW()
  WHERE id = p_pack_id;

  RETURN json_build_object('success', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- NETWORK ANALYTICS FUNCTION
-- ============================================================================

-- Get network analytics (for multi-school networks)
CREATE OR REPLACE FUNCTION get_network_analytics(
  p_network_id UUID,
  p_start_date DATE DEFAULT NULL,
  p_end_date DATE DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
  v_result JSON;
BEGIN
  -- Check if user has access to network
  IF NOT EXISTS (
    SELECT 1 FROM networks n
    JOIN profiles p ON p.tenant_id = ANY(
      SELECT tenant_id FROM organization_institutions oi
      WHERE oi.organization_id = n.organization_id
    )
    WHERE n.id = p_network_id
      AND p.id = auth.uid()
  ) THEN
    RETURN json_build_object('success', false, 'error', 'Access denied');
  END IF;

  -- Return basic analytics structure
  -- This is a placeholder - implement full analytics logic as needed
  v_result := json_build_object(
    'success', true,
    'network_id', p_network_id,
    'total_schools', 0,
    'total_students', 0,
    'total_staff', 0,
    'period', json_build_object(
      'start', p_start_date,
      'end', p_end_date
    )
  );

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- INVOICE FUNCTIONS
-- ============================================================================

-- Create invoice with items (atomic operation)
CREATE OR REPLACE FUNCTION create_invoice_with_items(
  p_student_id UUID,
  p_invoice_number TEXT,
  p_due_date DATE,
  p_items JSONB
)
RETURNS JSON AS $$
DECLARE
  v_tenant_id UUID;
  v_school_id UUID;
  v_invoice_id UUID;
  v_item JSONB;
BEGIN
  -- Get tenant and school from student
  SELECT s.tenant_id, p.school_id INTO v_tenant_id, v_school_id
  FROM students s
  JOIN profiles p ON s.profile_id = p.id
  WHERE s.id = p_student_id;

  IF v_tenant_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Student not found');
  END IF;

  -- Check tenant access
  IF v_tenant_id NOT IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()) THEN
    RETURN json_build_object('success', false, 'error', 'Access denied');
  END IF;

  -- Create invoice
  INSERT INTO invoices (
    tenant_id,
    student_id,
    invoice_number,
    due_date,
    status,
    total_amount,
    paid_amount,
    balance
  )
  VALUES (
    v_tenant_id,
    p_student_id,
    p_invoice_number,
    p_due_date,
    'pending',
    0, -- Will be calculated from items
    0,
    0
  )
  RETURNING id INTO v_invoice_id;

  -- Insert invoice items
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    INSERT INTO invoice_items (
      invoice_id,
      tenant_id,
      description,
      quantity,
      unit_price,
      total_price
    )
    VALUES (
      v_invoice_id,
      v_tenant_id,
      v_item->>'description',
      (v_item->>'quantity')::INTEGER,
      (v_item->>'unit_price')::NUMERIC,
      (v_item->>'total_price')::NUMERIC
    );
  END LOOP;

  -- Update invoice total
  UPDATE invoices
  SET total_amount = (
    SELECT COALESCE(SUM(total_price), 0)
    FROM invoice_items
    WHERE invoice_id = v_invoice_id
  ),
  balance = total_amount
  WHERE id = v_invoice_id;

  RETURN json_build_object('success', true, 'invoice_id', v_invoice_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Verify receipt uniqueness
CREATE OR REPLACE FUNCTION verify_receipt_uniqueness(
  p_receipt_number TEXT,
  p_tenant_id UUID
)
RETURNS JSON AS $$
DECLARE
  v_exists BOOLEAN;
BEGIN
  -- Check if receipt number already exists
  SELECT EXISTS(
    SELECT 1 FROM receipts
    WHERE receipt_number = p_receipt_number
      AND tenant_id = p_tenant_id
  ) INTO v_exists;

  RETURN json_build_object(
    'success', true,
    'is_unique', NOT v_exists,
    'exists', v_exists
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- HOD ASSIGNMENT FUNCTION
-- ============================================================================

-- Assign Head of Department
CREATE OR REPLACE FUNCTION assign_hod(
  p_staff_id UUID,
  p_department_id UUID
)
RETURNS JSON AS $$
DECLARE
  v_tenant_id UUID;
  v_school_id UUID;
BEGIN
  -- Get tenant and school from staff
  SELECT s.tenant_id, p.school_id INTO v_tenant_id, v_school_id
  FROM staff s
  JOIN profiles p ON s.profile_id = p.id
  WHERE s.id = p_staff_id;

  IF v_tenant_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Staff not found');
  END IF;

  -- Check tenant access
  IF v_tenant_id NOT IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()) THEN
    RETURN json_build_object('success', false, 'error', 'Access denied');
  END IF;

  -- Update or insert HOD assignment
  INSERT INTO user_roles (user_id, role, tenant_id, school_id, department_id, is_hod)
  VALUES (
    (SELECT profile_id FROM staff WHERE id = p_staff_id),
    'hod',
    v_tenant_id,
    v_school_id,
    p_department_id,
    true
  )
  ON CONFLICT (user_id, role, tenant_id, school_id, department_id)
  DO UPDATE SET is_hod = true;

  -- Update department HOD
  UPDATE departments
  SET hod_id = (SELECT profile_id FROM staff WHERE id = p_staff_id)
  WHERE id = p_department_id
    AND tenant_id = v_tenant_id;

  RETURN json_build_object('success', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- GRANTS
-- ============================================================================

GRANT EXECUTE ON FUNCTION increment_resource_downloads TO authenticated;
GRANT EXECUTE ON FUNCTION revoke_user_session TO authenticated;
GRANT EXECUTE ON FUNCTION revoke_all_other_sessions TO authenticated;
GRANT EXECUTE ON FUNCTION get_user_role_level TO authenticated;
GRANT EXECUTE ON FUNCTION increment_pack_downloads TO authenticated;
GRANT EXECUTE ON FUNCTION get_network_analytics TO authenticated;
GRANT EXECUTE ON FUNCTION create_invoice_with_items TO authenticated;
GRANT EXECUTE ON FUNCTION verify_receipt_uniqueness TO authenticated;
GRANT EXECUTE ON FUNCTION assign_hod TO authenticated;

DO $$ BEGIN
    RAISE NOTICE '✓ Missing RPC functions migration applied successfully';
END $$;

