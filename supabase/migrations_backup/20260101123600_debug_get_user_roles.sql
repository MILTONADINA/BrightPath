-- Debug function to check user roles (bypasses RLS for diagnostics)
-- This is a SECURITY DEFINER function that returns role data for debugging

CREATE OR REPLACE FUNCTION public.debug_get_user_roles(p_user_id UUID DEFAULT NULL)
RETURNS TABLE(
    user_id UUID,
    role TEXT,
    school_id UUID,
    tenant_id UUID,
    created_at TIMESTAMPTZ
) 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_check_user_id UUID;
BEGIN
    -- Use provided user_id or current user
    v_check_user_id := COALESCE(p_user_id, auth.uid());
    
    IF v_check_user_id IS NULL THEN
        RAISE EXCEPTION 'No user ID provided or authenticated';
    END IF;
    
    RETURN QUERY
    SELECT 
        ur.user_id,
        ur.role::TEXT,
        ur.school_id,
        ur.tenant_id,
        ur.created_at
    FROM public.user_roles ur
    WHERE ur.user_id = v_check_user_id;
END;
$$;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION public.debug_get_user_roles(UUID) TO authenticated;

COMMENT ON FUNCTION public.debug_get_user_roles(UUID) IS
'Debug function to check user roles. Uses SECURITY DEFINER to bypass RLS for diagnostics.';
