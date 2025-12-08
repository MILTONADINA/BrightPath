-- Get effective roles for a user
CREATE OR REPLACE FUNCTION get_effective_roles(p_user_id UUID)
RETURNS TABLE(role TEXT, tenant_id UUID, school_id UUID, department_id UUID)
LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  RETURN QUERY SELECT ur.role::TEXT, ur.tenant_id, ur.school_id, ur.department_id
  FROM user_roles ur WHERE ur.user_id = p_user_id;
END;
$$;
