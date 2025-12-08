-- ============================================================================
-- BrightPath RPC Functions Migration
-- Adds all RPC functions defined in types.ts for 100% compatibility
-- ============================================================================

-- DROP conflicting functions to allow recreation with new parameter names
DROP FUNCTION IF EXISTS initialize_tenant_for_signup(text,text,text,text,text,text);
DROP FUNCTION IF EXISTS initialize_tenant_for_group_signup(text,text,text,text,text);

-- ============================================================================
-- UTILITY FUNCTIONS
-- ============================================================================

-- Get current tenant ID from context
CREATE OR REPLACE FUNCTION current_tenant_id()
RETURNS UUID AS $$
  SELECT COALESCE(
    current_setting('app.current_tenant_id', true)::UUID,
    (SELECT tenant_id FROM profiles WHERE id = auth.uid())
  );
$$ LANGUAGE SQL STABLE;

-- Check if user is platform admin
CREATE OR REPLACE FUNCTION is_platform_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM platform_admins WHERE user_id = auth.uid()
  );
$$ LANGUAGE SQL STABLE;

-- ============================================================================
-- IMPORT LOCK FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION acquire_import_lock(
  p_entity_type TEXT,
  p_tenant_id UUID,
  p_user_id UUID
)
RETURNS JSON AS $$
DECLARE
  v_lock_id UUID;
  v_existing RECORD;
BEGIN
  -- Check for existing lock
  SELECT * INTO v_existing FROM import_locks 
  WHERE tenant_id = p_tenant_id 
    AND entity_type = p_entity_type 
    AND released_at IS NULL
    AND expires_at > now();
    
  IF FOUND THEN
    RETURN json_build_object(
      'success', false,
      'error', 'Lock already held',
      'locked_by', v_existing.locked_by,
      'expires_at', v_existing.expires_at
    );
  END IF;
  
  -- Create new lock
  INSERT INTO import_locks (tenant_id, entity_type, locked_by, expires_at)
  VALUES (p_tenant_id, p_entity_type, p_user_id, now() + interval '30 minutes')
  RETURNING id INTO v_lock_id;
  
  RETURN json_build_object('success', true, 'lock_id', v_lock_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION release_import_lock(
  p_entity_type TEXT,
  p_tenant_id UUID,
  p_user_id UUID
)
RETURNS BOOLEAN AS $$
BEGIN
  UPDATE import_locks 
  SET released_at = now()
  WHERE tenant_id = p_tenant_id 
    AND entity_type = p_entity_type 
    AND locked_by = p_user_id
    AND released_at IS NULL;
  RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- HOD ASSIGNMENT FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION assign_hod(
  p_department_id UUID,
  p_new_hod_id UUID,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
  v_old_hod_id UUID;
  v_tenant_id UUID;
BEGIN
  -- Get current HOD
  SELECT hod_id, tenant_id INTO v_old_hod_id, v_tenant_id 
  FROM departments WHERE id = p_department_id;
  
  -- Update department
  UPDATE departments SET hod_id = p_new_hod_id WHERE id = p_department_id;
  
  -- Create HOD assignment record
  INSERT INTO hod_assignments (tenant_id, department_id, hod_id, start_date, is_current)
  VALUES (v_tenant_id, p_department_id, p_new_hod_id, CURRENT_DATE, true);
  
  -- Mark previous as not current
  UPDATE hod_assignments SET is_current = false, end_date = CURRENT_DATE
  WHERE department_id = p_department_id AND hod_id = v_old_hod_id AND is_current = true;
  
  RETURN json_build_object(
    'success', true,
    'old_hod_id', v_old_hod_id,
    'new_hod_id', p_new_hod_id
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION notify_hod_assignment(
  p_assigned_by_name TEXT,
  p_department_id UUID,
  p_department_name TEXT,
  p_new_hod_id UUID,
  p_old_hod_id UUID,
  p_school_id UUID,
  p_tenant_id UUID
)
RETURNS VOID AS $$
BEGIN
  -- Insert notification for new HOD
  INSERT INTO notifications (tenant_id, user_id, title, message, type)
  VALUES (
    p_tenant_id,
    p_new_hod_id,
    'HOD Assignment',
    format('You have been assigned as Head of Department for %s by %s', p_department_name, p_assigned_by_name),
    'info'
  );
  
  -- Insert notification for old HOD if exists
  IF p_old_hod_id IS NOT NULL THEN
    INSERT INTO notifications (tenant_id, user_id, title, message, type)
    VALUES (
      p_tenant_id,
      p_old_hod_id,
      'HOD Assignment Changed',
      format('You are no longer Head of Department for %s', p_department_name),
      'info'
    );
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- QUOTA & RATE LIMITING FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION check_quota_available(
  p_tenant_id UUID,
  p_counter_key TEXT,
  p_increment INTEGER DEFAULT 1
)
RETURNS JSON AS $$
DECLARE
  v_current INTEGER;
  v_limit INTEGER;
  v_available BOOLEAN;
BEGIN
  -- Get current usage
  SELECT COALESCE(counter_value, 0) INTO v_current
  FROM usage_counters 
  WHERE tenant_id = p_tenant_id AND counter_key = p_counter_key;
  
  -- Get limit (placeholder - implement based on plan)
  v_limit := 1000; -- Default limit
  
  v_available := (COALESCE(v_current, 0) + p_increment) <= v_limit;
  
  RETURN json_build_object(
    'available', v_available,
    'current', COALESCE(v_current, 0),
    'limit', v_limit,
    'remaining', v_limit - COALESCE(v_current, 0)
  );
END;
$$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION check_and_increment_quota_atomic(
  p_tenant_id UUID,
  p_counter_key TEXT,
  p_increment INTEGER DEFAULT 1
)
RETURNS JSON AS $$
DECLARE
  v_result JSON;
BEGIN
  v_result := check_quota_available(p_tenant_id, p_counter_key, p_increment);
  
  IF (v_result->>'available')::boolean THEN
    INSERT INTO usage_counters (tenant_id, counter_key, counter_value, period_start)
    VALUES (p_tenant_id, p_counter_key, p_increment, CURRENT_DATE)
    ON CONFLICT (tenant_id, counter_key, period_start) 
    DO UPDATE SET counter_value = usage_counters.counter_value + p_increment;
  END IF;
  
  RETURN v_result;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION increment_usage_counter(
  p_tenant_id UUID,
  p_counter_key TEXT,
  p_increment INTEGER DEFAULT 1
)
RETURNS JSON AS $$
BEGIN
  INSERT INTO usage_counters (tenant_id, counter_key, counter_value, period_start)
  VALUES (p_tenant_id, p_counter_key, p_increment, CURRENT_DATE)
  ON CONFLICT (tenant_id, counter_key, period_start) 
  DO UPDATE SET counter_value = usage_counters.counter_value + p_increment;
  
  RETURN json_build_object('success', true);
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION check_rate_limit(
  p_endpoint_key TEXT,
  p_scope_id TEXT,
  p_scope_type TEXT
)
RETURNS JSON AS $$
DECLARE
  v_config RECORD;
  v_current INTEGER;
  v_window_start TIMESTAMPTZ;
BEGIN
  -- Get rate limit config
  SELECT * INTO v_config FROM rate_limit_configs 
  WHERE endpoint = p_endpoint_key AND is_active = true
  LIMIT 1;
  
  IF NOT FOUND THEN
    RETURN json_build_object('allowed', true, 'remaining', -1);
  END IF;
  
  v_window_start := now() - (v_config.window_seconds || ' seconds')::interval;
  
  -- Count requests in window
  SELECT COUNT(*) INTO v_current FROM rate_limit_log
  WHERE identifier = p_scope_id AND endpoint = p_endpoint_key AND created_at > v_window_start;
  
  -- Log this request
  INSERT INTO rate_limit_log (identifier, endpoint, window_start, blocked)
  VALUES (p_scope_id, p_endpoint_key, now(), v_current >= v_config.max_requests);
  
  RETURN json_build_object(
    'allowed', v_current < v_config.max_requests,
    'current', v_current,
    'limit', v_config.max_requests,
    'remaining', GREATEST(0, v_config.max_requests - v_current - 1),
    'reset_at', v_window_start + (v_config.window_seconds || ' seconds')::interval
  );
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- SESSION MANAGEMENT FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION revoke_user_session(
  p_session_id UUID,
  p_user_id UUID
)
RETURNS BOOLEAN AS $$
BEGIN
  UPDATE user_sessions SET revoked_at = now()
  WHERE id = p_session_id AND user_id = p_user_id AND revoked_at IS NULL;
  RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION revoke_all_other_sessions(
  p_current_session_id UUID,
  p_user_id UUID
)
RETURNS INTEGER AS $$
DECLARE
  v_count INTEGER;
BEGIN
  UPDATE user_sessions SET revoked_at = now()
  WHERE user_id = p_user_id AND id != p_current_session_id AND revoked_at IS NULL;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- INVOICE & PAYMENT FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION create_invoice_with_items(
  p_student_id UUID,
  p_term_id UUID,
  p_items JSON,
  p_notes TEXT,
  p_due_date DATE
)
RETURNS JSON AS $$
DECLARE
  v_invoice_id UUID;
  v_total NUMERIC := 0;
  v_item RECORD;
  v_tenant_id UUID;
BEGIN
  -- Get tenant ID
  SELECT tenant_id INTO v_tenant_id FROM students WHERE id = p_student_id;
  
  -- Calculate total
  FOR v_item IN SELECT * FROM json_array_elements(p_items)
  LOOP
    v_total := v_total + (v_item.value->>'amount')::NUMERIC;
  END LOOP;
  
  -- Create invoice
  INSERT INTO invoices (tenant_id, student_id, term_id, total_amount, due_date, notes, status)
  VALUES (v_tenant_id, p_student_id, p_term_id, v_total, p_due_date, p_notes, 'pending')
  RETURNING id INTO v_invoice_id;
  
  -- Create invoice items
  FOR v_item IN SELECT * FROM json_array_elements(p_items)
  LOOP
    INSERT INTO invoice_items (invoice_id, description, unit_price, quantity, total_price)
    VALUES (
      v_invoice_id,
      v_item.value->>'description',
      (v_item.value->>'amount')::NUMERIC,
      1,
      (v_item.value->>'amount')::NUMERIC
    );
  END LOOP;
  
  RETURN json_build_object(
    'success', true,
    'invoice_id', v_invoice_id,
    'total', v_total
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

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
  v_payment_id UUID;
  v_receipt_number TEXT;
  v_invoice RECORD;
  v_new_paid NUMERIC;
BEGIN
  -- Check idempotency
  IF p_idempotency_key IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM idempotency_keys WHERE key = p_idempotency_key) THEN
      RETURN json_build_object('success', false, 'error', 'Duplicate request');
    END IF;
    INSERT INTO idempotency_keys (key, request_path) VALUES (p_idempotency_key, 'record_payment_atomic');
  END IF;
  
  -- Get invoice
  SELECT * INTO v_invoice FROM invoices WHERE id = p_invoice_id;
  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Invoice not found');
  END IF;
  
  -- Generate receipt number
  v_receipt_number := 'RCP-' || to_char(now(), 'YYYYMMDD') || '-' || floor(random() * 10000)::TEXT;
  
  -- Create payment record
  INSERT INTO payments (tenant_id, invoice_id, amount, payment_method, reference_number, phone_number, status)
  VALUES (v_invoice.tenant_id, p_invoice_id, p_amount, p_payment_method, p_payment_reference, p_phone_number, 'completed')
  RETURNING id INTO v_payment_id;
  
  -- Update invoice
  v_new_paid := COALESCE(v_invoice.paid_amount, 0) + p_amount;
  UPDATE invoices SET 
    paid_amount = v_new_paid,
    status = CASE WHEN v_new_paid >= total_amount THEN 'paid' ELSE 'partial' END
  WHERE id = p_invoice_id;
  
  -- Create receipt
  INSERT INTO receipts (tenant_id, payment_id, receipt_number, amount, payment_method)
  VALUES (v_invoice.tenant_id, v_payment_id, v_receipt_number, p_amount, p_payment_method);
  
  RETURN json_build_object(
    'success', true,
    'payment_id', v_payment_id,
    'receipt_number', v_receipt_number
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION generate_receipt_number(p_tenant_id UUID)
RETURNS TEXT AS $$
DECLARE
  v_counter INTEGER;
BEGIN
  -- Get next counter
  SELECT COALESCE(MAX(CAST(SUBSTRING(receipt_number FROM '[0-9]+$') AS INTEGER)), 0) + 1
  INTO v_counter FROM receipts WHERE tenant_id = p_tenant_id;
  
  RETURN 'RCP-' || to_char(now(), 'YYYYMMDD') || '-' || lpad(v_counter::TEXT, 5, '0');
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION verify_receipt_uniqueness(
  p_receipt_number TEXT,
  p_tenant_id UUID DEFAULT NULL
)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN NOT EXISTS (SELECT 1 FROM receipts WHERE receipt_number = p_receipt_number);
END;
$$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION get_overdue_invoices(days_overdue INTEGER DEFAULT 0)
RETURNS TABLE (
  invoice_id UUID,
  student_id UUID,
  student_name TEXT,
  tenant_id UUID,
  total_amount NUMERIC,
  paid_amount NUMERIC,
  balance NUMERIC,
  due_date DATE,
  days_past_due INTEGER,
  guardian_email TEXT,
  guardian_phone TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    i.id AS invoice_id,
    i.student_id,
    p.full_name AS student_name,
    i.tenant_id,
    i.total_amount,
    COALESCE(i.paid_amount, 0) AS paid_amount,
    i.total_amount - COALESCE(i.paid_amount, 0) AS balance,
    i.due_date,
    (CURRENT_DATE - i.due_date)::INTEGER AS days_past_due,
    NULL::TEXT AS guardian_email,
    NULL::TEXT AS guardian_phone
  FROM invoices i
  JOIN students s ON i.student_id = s.id
  JOIN profiles p ON s.profile_id = p.id
  WHERE i.status IN ('pending', 'partial', 'overdue')
    AND i.due_date < CURRENT_DATE - days_overdue
  ORDER BY days_past_due DESC;
END;
$$ LANGUAGE plpgsql STABLE;

-- ============================================================================
-- STAFF & PROFILE FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION create_staff_with_profile(
  p_full_name TEXT,
  p_email TEXT,
  p_phone TEXT,
  p_department_id UUID,
  p_hire_date DATE
)
RETURNS TABLE (profile_id UUID, staff_id UUID) AS $$
DECLARE
  v_profile_id UUID;
  v_staff_id UUID;
  v_tenant_id UUID;
BEGIN
  -- Get tenant from department
  SELECT tenant_id INTO v_tenant_id FROM departments WHERE id = p_department_id;
  
  -- Create profile
  INSERT INTO profiles (tenant_id, full_name, email, phone)
  VALUES (v_tenant_id, p_full_name, p_email, p_phone)
  RETURNING id INTO v_profile_id;
  
  -- Create staff record
  INSERT INTO staff (tenant_id, profile_id, department_id, hire_date)
  VALUES (v_tenant_id, v_profile_id, p_department_id, p_hire_date)
  RETURNING id INTO v_staff_id;
  
  RETURN QUERY SELECT v_profile_id, v_staff_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION create_student_with_profile(
  p_full_name TEXT,
  p_email TEXT,
  p_phone TEXT,
  p_date_of_birth DATE,
  p_gender TEXT,
  p_admission_number TEXT,
  p_admission_date DATE,
  p_guardian_name TEXT,
  p_guardian_phone TEXT,
  p_guardian_email TEXT,
  p_guardian_relationship TEXT,
  p_medical_info TEXT DEFAULT NULL
)
RETURNS TABLE (profile_id UUID, student_id UUID) AS $$
DECLARE
  v_profile_id UUID;
  v_student_id UUID;
  v_tenant_id UUID;
BEGIN
  v_tenant_id := current_tenant_id();
  
  -- Create profile
  INSERT INTO profiles (tenant_id, full_name, email, phone)
  VALUES (v_tenant_id, p_full_name, p_email, p_phone)
  RETURNING id INTO v_profile_id;
  
  -- Create student record
  INSERT INTO students (tenant_id, profile_id, admission_number, date_of_birth, gender, admission_date, medical_info)
  VALUES (v_tenant_id, v_profile_id, p_admission_number, p_date_of_birth, p_gender, p_admission_date, p_medical_info)
  RETURNING id INTO v_student_id;
  
  -- Create guardian
  INSERT INTO guardians (tenant_id, first_name, last_name, phone, email, relationship, is_primary)
  VALUES (v_tenant_id, split_part(p_guardian_name, ' ', 1), split_part(p_guardian_name, ' ', 2), p_guardian_phone, p_guardian_email, p_guardian_relationship, true);
  
  RETURN QUERY SELECT v_profile_id, v_student_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION get_staff_departments(p_staff_id UUID)
RETURNS TABLE (
  department_id UUID,
  department_name TEXT,
  department_code TEXT,
  is_primary BOOLEAN
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    sd.department_id,
    d.name AS department_name,
    d.code AS department_code,
    sd.is_primary
  FROM staff_departments sd
  JOIN departments d ON sd.department_id = d.id
  WHERE sd.staff_id = p_staff_id;
END;
$$ LANGUAGE plpgsql STABLE;

-- ============================================================================
-- CALENDAR & EVENT FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION get_event_attendees(p_event_id UUID)
RETURNS TABLE (
  user_id UUID,
  full_name TEXT,
  email TEXT,
  phone TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    cea.user_id,
    p.full_name,
    p.email,
    p.phone
  FROM calendar_event_attendees cea
  JOIN profiles p ON cea.user_id = p.id
  WHERE cea.event_id = p_event_id;
END;
$$ LANGUAGE plpgsql STABLE;

-- ============================================================================
-- TENANT & ENTITLEMENT FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION get_tenant_entitlements(p_tenant_id UUID)
RETURNS TABLE (
  feature_key TEXT,
  is_enabled BOOLEAN,
  limit_value INTEGER
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    COALESCE(tfo.feature_key, fc.key) AS feature_key,
    COALESCE(tfo.is_enabled, fc.default_enabled) AS is_enabled,
    COALESCE(tfo.limit_value, fc.default_limit) AS limit_value
  FROM feature_catalog fc
  LEFT JOIN tenant_feature_overrides tfo ON fc.key = tfo.feature_key AND tfo.tenant_id = p_tenant_id;
END;
$$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION initialize_tenant_for_signup(
  p_school_name TEXT,
  p_school_type TEXT,
  p_country_code TEXT,
  p_currency TEXT,
  p_full_name TEXT,
  p_email TEXT
)
RETURNS TABLE (tenant_id UUID, school_id UUID) AS $$
DECLARE
  v_org_id UUID;
  v_tenant_id UUID;
  v_school_id UUID;
BEGIN
  -- Create organization
  INSERT INTO organizations (name) VALUES (p_school_name || ' Org')
  RETURNING id INTO v_org_id;
  
  -- Create tenant
  INSERT INTO tenants (organization_id, name, country_code, currency, slug)
  VALUES (v_org_id, p_school_name, p_country_code, p_currency, lower(replace(p_school_name, ' ', '-')))
  RETURNING id INTO v_tenant_id;
  
  -- Create school
  INSERT INTO schools (tenant_id, name, school_type)
  VALUES (v_tenant_id, p_school_name, p_school_type)
  RETURNING id INTO v_school_id;
  
  RETURN QUERY SELECT v_tenant_id, v_school_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION initialize_tenant_for_group_signup(
  p_org_name TEXT,
  p_country_code TEXT,
  p_currency TEXT,
  p_full_name TEXT,
  p_email TEXT
)
RETURNS TABLE (tenant_id UUID) AS $$
DECLARE
  v_org_id UUID;
  v_tenant_id UUID;
BEGIN
  -- Create organization
  INSERT INTO organizations (name) VALUES (p_org_name)
  RETURNING id INTO v_org_id;
  
  -- Create tenant
  INSERT INTO tenants (organization_id, name, country_code, currency, slug)
  VALUES (v_org_id, p_org_name, p_country_code, p_currency, lower(replace(p_org_name, ' ', '-')))
  RETURNING id INTO v_tenant_id;
  
  RETURN QUERY SELECT v_tenant_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- ORGANIZATION ACCESS FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION get_user_organizations(_user_id UUID)
RETURNS TABLE (org_id UUID) AS $$
BEGIN
  RETURN QUERY
  SELECT organization_id FROM org_users WHERE user_id = _user_id AND is_active = true;
END;
$$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION is_org_admin(_org_id UUID, _user_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM org_users 
    WHERE organization_id = _org_id AND user_id = _user_id AND role = 'org_admin' AND is_active = true
  );
END;
$$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION is_org_billing(_org_id UUID, _user_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM org_users 
    WHERE organization_id = _org_id AND user_id = _user_id AND role IN ('org_admin', 'org_billing') AND is_active = true
  );
END;
$$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION is_org_member(_org_id UUID, _user_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM org_users WHERE organization_id = _org_id AND user_id = _user_id AND is_active = true
  );
END;
$$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION is_network_admin(p_network_id UUID, p_user_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM network_users 
    WHERE network_id = p_network_id AND user_id = p_user_id AND role = 'admin' AND is_active = true
  );
END;
$$ LANGUAGE plpgsql STABLE;

-- ============================================================================
-- ROLE & PERMISSION FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM user_roles WHERE user_id = _user_id AND role = _role
  );
END;
$$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION has_role_in_department(p_user_id UUID, p_role TEXT, p_department_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM user_roles ur
    JOIN staff s ON ur.user_id = s.profile_id
    WHERE ur.user_id = p_user_id 
      AND ur.role::TEXT = p_role 
      AND (ur.department_id = p_department_id OR s.department_id = p_department_id)
  );
END;
$$ LANGUAGE plpgsql STABLE;

-- ============================================================================
-- COMMUNICATION FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION initialize_communication_permissions(p_tenant_id UUID)
RETURNS VOID AS $$
DECLARE
  v_roles app_role[] := ARRAY['owner', 'principal', 'admin', 'hod', 'teacher'];
  v_role app_role;
BEGIN
  FOREACH v_role IN ARRAY v_roles
  LOOP
    INSERT INTO communication_permissions (tenant_id, role, channel, can_send, can_broadcast)
    VALUES 
      (p_tenant_id, v_role, 'sms', true, v_role IN ('owner', 'principal', 'admin')),
      (p_tenant_id, v_role, 'email', true, v_role IN ('owner', 'principal', 'admin')),
      (p_tenant_id, v_role, 'whatsapp', true, v_role IN ('owner', 'principal', 'admin'))
    ON CONFLICT (tenant_id, role, channel) DO NOTHING;
  END LOOP;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION is_email_whitelisted(p_email TEXT, p_user_type TEXT)
RETURNS JSON AS $$
DECLARE
  v_domain TEXT;
  v_whitelisted BOOLEAN := false;
BEGIN
  v_domain := split_part(p_email, '@', 2);
  
  -- Check domain whitelist
  SELECT EXISTS (
    SELECT 1 FROM email_whitelist WHERE email_pattern = v_domain AND is_active = true
  ) OR EXISTS (
    SELECT 1 FROM email_whitelist WHERE email_pattern = p_email AND is_active = true
  ) INTO v_whitelisted;
  
  RETURN json_build_object('whitelisted', v_whitelisted, 'domain', v_domain);
END;
$$ LANGUAGE plpgsql STABLE;

-- ============================================================================
-- MISC UTILITY FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION increment_resource_download(p_resource_id UUID)
RETURNS VOID AS $$
BEGIN
  UPDATE course_materials SET download_count = download_count + 1 WHERE id = p_resource_id;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION verify_invitation_and_setup(
  p_email TEXT,
  p_temporary_password TEXT,
  p_new_password TEXT
)
RETURNS JSON AS $$
DECLARE
  v_invitation RECORD;
BEGIN
  -- Find pending invitation
  SELECT * INTO v_invitation FROM principal_invitations 
  WHERE email = p_email AND accepted_at IS NULL AND expires_at > now()
  LIMIT 1;
  
  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Invalid or expired invitation');
  END IF;
  
  -- Mark invitation as accepted
  UPDATE principal_invitations SET accepted_at = now() WHERE id = v_invitation.id;
  
  RETURN json_build_object('success', true, 'invitation_id', v_invitation.id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION verify_student_pin(
  p_admission_number TEXT,
  p_date_of_birth DATE,
  p_pin TEXT
)
RETURNS JSON AS $$
DECLARE
  v_student RECORD;
  v_pin_record RECORD;
BEGIN
  -- Find student
  SELECT s.*, p.full_name INTO v_student 
  FROM students s JOIN profiles p ON s.profile_id = p.id
  WHERE s.admission_number = p_admission_number AND s.date_of_birth = p_date_of_birth;
  
  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Student not found');
  END IF;
  
  -- Check PIN
  SELECT * INTO v_pin_record FROM student_pin_verification WHERE student_id = v_student.id;
  
  IF NOT FOUND OR v_pin_record.pin_hash != crypt(p_pin, v_pin_record.pin_hash) THEN
    -- Increment attempts
    UPDATE student_pin_verification SET attempts = attempts + 1 WHERE student_id = v_student.id;
    RETURN json_build_object('success', false, 'error', 'Invalid PIN');
  END IF;
  
  -- Success
  UPDATE student_pin_verification SET attempts = 0, last_verified_at = now() WHERE student_id = v_student.id;
  
  RETURN json_build_object(
    'success', true,
    'student_id', v_student.id,
    'full_name', v_student.full_name
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- GRANT PERMISSIONS
-- ============================================================================

GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated, service_role;
