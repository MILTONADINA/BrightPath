
-- FIX CRITICAL SECURITY ISSUE: Add tenant isolation to profiles and staff RLS policies

-- ============================================================================
-- PROFILES TABLE - Add tenant_id filtering
-- ============================================================================

-- Drop the insecure "Admins view all profiles" policy
DROP POLICY IF EXISTS "Admins view all profiles" ON public.profiles;

-- Create secure policy that filters by tenant_id
CREATE POLICY "Admins view profiles in their tenant"
ON public.profiles
FOR SELECT
TO public
USING (
  (tenant_id = get_user_tenant(auth.uid()) AND has_role(auth.uid(), 'admin'::app_role))
  OR (tenant_id = get_user_tenant(auth.uid()) AND has_role(auth.uid(), 'principal'::app_role))
  OR (tenant_id = get_user_tenant(auth.uid()) AND has_role(auth.uid(), 'owner'::app_role))
);

-- ============================================================================
-- STAFF TABLE - Add tenant_id filtering via profiles
-- ============================================================================

-- Drop the insecure staff policies
DROP POLICY IF EXISTS "Admins view all staff" ON public.staff;
DROP POLICY IF EXISTS "Admins manage staff" ON public.staff;

-- Create secure SELECT policy for staff
CREATE POLICY "Admins view staff in their tenant"
ON public.staff
FOR SELECT
TO public
USING (
  profile_id IN (
    SELECT id FROM public.profiles 
    WHERE tenant_id = get_user_tenant(auth.uid())
  )
  AND (
    has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'principal'::app_role)
    OR has_role(auth.uid(), 'owner'::app_role)
    OR profile_id = auth.uid()
  )
);

-- Create secure ALL (INSERT, UPDATE, DELETE) policy for staff
CREATE POLICY "Admins manage staff in their tenant"
ON public.staff
FOR ALL
TO public
USING (
  profile_id IN (
    SELECT id FROM public.profiles 
    WHERE tenant_id = get_user_tenant(auth.uid())
  )
  AND (
    has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'principal'::app_role)
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = staff.profile_id 
    AND tenant_id = get_user_tenant(auth.uid())
  )
  AND (
    has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'principal'::app_role)
  )
);
