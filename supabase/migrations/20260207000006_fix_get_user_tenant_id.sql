-- Migration: Fix get_user_tenant_id() to query profiles table
-- Purpose: The RLS helper function was querying public.users but the app 
--          stores user data in public.profiles. This caused 403 Forbidden 
--          errors on tables like notifications.

-- Drop and recreate the function to query profiles instead of users
CREATE OR REPLACE FUNCTION public.get_user_tenant_id()
RETURNS UUID AS $$
  SELECT tenant_id FROM public.profiles WHERE id = (SELECT auth.uid());
$$ LANGUAGE SQL SECURITY DEFINER SET search_path = '';

-- Also update the notifications policy to allow users to see their own notifications
-- even if they don't have a tenant_id match (useful for recipient_id based access)
DROP POLICY IF EXISTS notifications_select ON public.notifications;
CREATE POLICY notifications_select ON public.notifications FOR SELECT USING (
  recipient_id = (SELECT auth.uid())
  OR tenant_id = public.get_user_tenant_id() 
  OR public.is_platform_admin()
);

-- Add a comment for documentation
COMMENT ON FUNCTION public.get_user_tenant_id() IS 
  'Returns the tenant_id of the currently authenticated user from the profiles table';
