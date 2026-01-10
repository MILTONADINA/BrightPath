-- Fix get_imported_staff_without_auth RPC function return type mismatch
-- Error: column 2 (full_name) returns varchar(255) but function expects text

-- Drop and recreate with proper type casting
DROP FUNCTION IF EXISTS get_imported_staff_without_auth(UUID);

CREATE OR REPLACE FUNCTION get_imported_staff_without_auth(p_tenant_id UUID)
RETURNS TABLE (
  id UUID, 
  full_name TEXT,  -- Expecting TEXT
  email TEXT, 
  phone TEXT, 
  role TEXT, 
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    p.id, 
    p.full_name::TEXT,  -- Explicitly cast VARCHAR to TEXT
    p.email::TEXT,       -- Explicitly cast to TEXT
    p.phone::TEXT,       -- Explicitly cast to TEXT  
    ur.role::TEXT,       -- Explicitly cast to TEXT
    p.created_at
  FROM profiles p
  INNER JOIN user_roles ur ON p.id = ur.user_id
  LEFT JOIN auth.users au ON p.id = au.id  
  WHERE p.tenant_id = p_tenant_id AND au.id IS NULL
    AND ur.role IN ('teacher', 'admin', 'principal', 'hod', 'exam_officer', 'finance', 'school_admin')
  ORDER BY p.created_at DESC;
END;
$$;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION get_imported_staff_without_auth(UUID) TO authenticated;
