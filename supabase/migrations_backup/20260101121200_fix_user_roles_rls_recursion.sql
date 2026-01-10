-- Migration: Fix RLS policy infinite recursion for user_roles
-- The previous policy caused infinite recursion by referencing user_roles within its own policy
-- This simplified version only allows users to read their own roles

-- Drop the problematic policies
DROP POLICY IF EXISTS "Admins can read roles for their org" ON public.user_roles;
DROP POLICY IF EXISTS "Users can read their own roles" ON public.user_roles;

-- Create simple policy: users can ONLY read their own roles
-- This avoids recursion by not referencing user_roles within the policy
CREATE POLICY "Users can read their own roles"
ON public.user_roles
FOR SELECT
USING (user_id = auth.uid());

-- Note: If admins need to read other users' roles, a SECURITY DEFINER function should be used
-- rather than an RLS policy that queries the same table

COMMENT ON POLICY "Users can read their own roles" ON public.user_roles IS
'Simple policy: users can only read their own role assignments. No recursion.';
