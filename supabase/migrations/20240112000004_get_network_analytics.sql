-- Get network analytics
CREATE OR REPLACE FUNCTION get_network_analytics(p_organization_id UUID)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE v_school_count INTEGER := 0; v_student_count INTEGER := 0; v_staff_count INTEGER := 0;
BEGIN
  SELECT COUNT(*) INTO v_school_count FROM tenants t WHERE t.organization_id = p_organization_id;
  SELECT COUNT(*) INTO v_student_count FROM students s JOIN tenants t ON s.tenant_id = t.id WHERE t.organization_id = p_organization_id;
  SELECT COUNT(*) INTO v_staff_count FROM staff st JOIN tenants t ON st.tenant_id = t.id WHERE t.organization_id = p_organization_id;
  RETURN jsonb_build_object('school_count', v_school_count, 'student_count', v_student_count, 'staff_count', v_staff_count, 'calculated_at', NOW());
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('school_count', 0, 'student_count', 0, 'staff_count', 0, 'error', SQLERRM);
END;
$$;
