-- Migration: Add RLS policy for user_roles to allow users to read their own roles
-- This fixes the issue where AuthContext cannot fetch user roles from the database

-- Enable RLS on user_roles if not already enabled
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Drop existing policy if it exists (for idempotency)
DROP POLICY IF EXISTS "Users can read their own roles" ON public.user_roles;

-- Create policy to allow users to read their own roles
CREATE POLICY "Users can read their own roles"
ON public.user_roles
FOR SELECT
USING (user_id = auth.uid());

-- Also allow admins/owners to read roles for users in their organization
DROP POLICY IF EXISTS "Admins can read roles for their org" ON public.user_roles;

CREATE POLICY "Admins can read roles for their org"
ON public.user_roles
FOR SELECT
USING (
    EXISTS (
        SELECT 1 FROM public.user_roles ur
        WHERE ur.user_id = auth.uid()
        AND ur.role IN ('admin', 'school_admin', 'owner', 'school_owner', 'platform_admin')
        AND ur.tenant_id = public.user_roles.tenant_id
    )
);

-- Add comment for documentation
COMMENT ON POLICY "Users can read their own roles" ON public.user_roles IS
'Allows authenticated users to read their own role assignments';

COMMENT ON POLICY "Admins can read roles for their org" ON public.user_roles IS
'Allows admins/owners to read role assignments for users in their tenant';
