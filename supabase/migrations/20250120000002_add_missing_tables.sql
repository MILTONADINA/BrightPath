-- Migration: Add Missing Tables for Frontend Compatibility
-- Created: 2025-01-20
-- Purpose: Add missing tables referenced by frontend code

-- ============================================================================
-- MISSING TABLES THAT FRONTEND REFERENCES
-- ============================================================================

-- Table: shared_resources (referenced in useSharedResources.ts)
-- Use library_books as the base and create a view if needed
CREATE OR REPLACE VIEW shared_resources AS
SELECT
  id,
  title as name,
  description,
  file_path,
  file_size,
  mime_type,
  tenant_id,
  created_at,
  updated_at,
  0 as download_count,
  NULL as last_downloaded_at
FROM library_books;

-- Table: security_events (use existing security_audit_log)
-- Create alias view for compatibility
CREATE OR REPLACE VIEW security_events AS
SELECT
  id,
  event_type,
  user_id,
  tenant_id,
  severity,
  description,
  metadata,
  created_at
FROM security_audit_log;

-- Table: airtel_settings (use integration_settings with provider filter)
CREATE OR REPLACE VIEW airtel_settings AS
SELECT
  id,
  tenant_id,
  configuration,
  is_enabled,
  created_at,
  updated_at
FROM integration_settings
WHERE provider = 'airtel_money';

-- Table: mtn_settings (use integration_settings with provider filter)
CREATE OR REPLACE VIEW mtn_settings AS
SELECT
  id,
  tenant_id,
  configuration,
  is_enabled,
  created_at,
  updated_at
FROM integration_settings
WHERE provider = 'mtn_momo';

-- Table: payment_plans (use subscription_plans as base)
CREATE OR REPLACE VIEW payment_plans AS
SELECT
  id,
  name,
  description,
  monthly_price as amount,
  billing_cycle,
  is_active,
  created_at,
  updated_at
FROM subscription_plans;

-- ============================================================================
-- MISSING RPC FUNCTIONS
-- ============================================================================

-- Function: increment_resource_download
CREATE OR REPLACE FUNCTION increment_resource_download(p_resource_id UUID)
RETURNS VOID AS $$
BEGIN
  UPDATE library_books
  SET download_count = COALESCE(download_count, 0) + 1,
      last_downloaded_at = NOW()
  WHERE id = p_resource_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function: assign_hod
CREATE OR REPLACE FUNCTION assign_hod(
  p_user_id UUID,
  p_department_id UUID,
  p_tenant_id UUID
)
RETURNS JSON AS $$
DECLARE
  v_existing_hod UUID;
BEGIN
  -- Check if department already has an HOD
  SELECT user_id INTO v_existing_hod
  FROM user_roles
  WHERE role = 'hod'
    AND department_id = p_department_id
    AND tenant_id = p_tenant_id;

  -- Remove existing HOD role if exists
  IF v_existing_hod IS NOT NULL THEN
    DELETE FROM user_roles
    WHERE user_id = v_existing_hod
      AND role = 'hod'
      AND department_id = p_department_id;
  END IF;

  -- Assign new HOD
  INSERT INTO user_roles (user_id, role, department_id, tenant_id)
  VALUES (p_user_id, 'hod', p_department_id, p_tenant_id)
  ON CONFLICT (user_id, role, tenant_id, department_id) DO NOTHING;

  RETURN json_build_object('success', true, 'previous_hod', v_existing_hod);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function: verify_receipt_uniqueness
CREATE OR REPLACE FUNCTION verify_receipt_uniqueness(
  p_receipt_number TEXT,
  p_tenant_id UUID
)
RETURNS BOOLEAN AS $$
DECLARE
  v_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO v_count
  FROM payments
  WHERE payment_reference = p_receipt_number
    AND tenant_id = p_tenant_id;

  RETURN v_count = 0;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function: revoke_user_session
CREATE OR REPLACE FUNCTION revoke_user_session(
  p_session_id TEXT,
  p_user_id UUID
)
RETURNS BOOLEAN AS $$
BEGIN
  UPDATE user_sessions
  SET is_active = false,
      revoked_at = NOW()
  WHERE session_id = p_session_id
    AND user_id = p_user_id;

  RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function: revoke_all_other_sessions
CREATE OR REPLACE FUNCTION revoke_all_other_sessions(
  p_current_session_id TEXT,
  p_user_id UUID
)
RETURNS INTEGER AS $$
DECLARE
  v_revoked_count INTEGER;
BEGIN
  UPDATE user_sessions
  SET is_active = false,
      revoked_at = NOW()
  WHERE user_id = p_user_id
    AND session_id != p_current_session_id
    AND is_active = true;

  GET DIAGNOSTICS v_revoked_count = ROW_COUNT;
  RETURN v_revoked_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant permissions
GRANT EXECUTE ON FUNCTION increment_resource_download TO authenticated;
GRANT EXECUTE ON FUNCTION assign_hod TO authenticated;
GRANT EXECUTE ON FUNCTION verify_receipt_uniqueness TO authenticated;
GRANT EXECUTE ON FUNCTION revoke_user_session TO authenticated;
GRANT EXECUTE ON FUNCTION revoke_all_other_sessions TO authenticated;

-- ============================================================================
-- COMMENTS
-- ============================================================================

COMMENT ON VIEW shared_resources IS 'Compatibility view for shared resources (maps to library_books)';
COMMENT ON VIEW security_events IS 'Compatibility view for security events (maps to security_audit_log)';
COMMENT ON FUNCTION increment_resource_download IS 'Increments download count for library resources';
COMMENT ON FUNCTION assign_hod IS 'Assigns Head of Department role to a user';
COMMENT ON FUNCTION verify_receipt_uniqueness IS 'Verifies payment receipt number is unique within tenant';
COMMENT ON FUNCTION revoke_user_session IS 'Revokes a specific user session';
COMMENT ON FUNCTION revoke_all_other_sessions IS 'Revokes all sessions except the current one';
