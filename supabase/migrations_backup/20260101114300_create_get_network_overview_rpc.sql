-- Migration: Create get_network_overview RPC function
-- Purpose: Provides network/school overview data for Owner Dashboard
-- Called by: src/pages/owner/OwnerDashboard.tsx

-- Drop existing function if it exists (for idempotency)
DROP FUNCTION IF EXISTS public.get_network_overview(UUID);

-- Create the RPC function
CREATE OR REPLACE FUNCTION public.get_network_overview(network_org_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    result JSONB;
    schools_data JSONB;
BEGIN
    -- Verify the caller has access to this organization
    -- (RLS will also apply, but this is an additional check)
    IF NOT EXISTS (
        SELECT 1 FROM user_roles ur
        WHERE ur.user_id = auth.uid()
        AND ur.school_id = network_org_id
        AND ur.role IN ('owner', 'school_owner', 'admin', 'school_admin')
    ) THEN
        RAISE EXCEPTION 'Access denied to organization %', network_org_id;
    END IF;

    -- Get all schools in this network (for now, just the single org)
    -- In a multi-school network, this would query by tenant_id
    SELECT COALESCE(jsonb_agg(school_data), '[]'::jsonb)
    INTO schools_data
    FROM (
        SELECT jsonb_build_object(
            'id', o.id,
            'name', o.name,
            'location', o.address,
            'school_type', o.school_level,
            'principal_name', (
                SELECT p.full_name
                FROM user_roles ur
                JOIN profiles p ON p.id = ur.user_id
                WHERE ur.school_id = o.id
                AND ur.role = 'principal'
                LIMIT 1
            ),
            'student_count', (
                SELECT COUNT(*)
                FROM students s
                WHERE s.organization_id = o.id
                AND s.current_status = 'active'
            ),
            'staff_count', (
                SELECT COUNT(*)
                FROM staff st
                WHERE st.organization_id = o.id
            ),
            'status', COALESCE(o.status, 'active'),
            'created_at', o.created_at
        ) AS school_data
        FROM organizations o
        WHERE o.id = network_org_id
           OR o.tenant_id = (SELECT tenant_id FROM organizations WHERE id = network_org_id)
    ) subq;

    -- Build the result
    result := jsonb_build_object('schools', schools_data);

    RETURN result;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION public.get_network_overview(UUID) TO authenticated;

-- Add comment for documentation
COMMENT ON FUNCTION public.get_network_overview(UUID) IS 
'Returns network overview data including all schools with stats for the Owner Dashboard.
Parameters:
  - network_org_id: The organization ID to get network overview for
Returns:
  - JSONB object with "schools" array containing school data with counts';
