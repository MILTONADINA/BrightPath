-- Fix infinite recursion in RLS policies for org_users and network_users

-- Drop existing problematic policies
DROP POLICY IF EXISTS "Org admins manage org users" ON public.org_users;
DROP POLICY IF EXISTS "Users view own org membership" ON public.org_users;
DROP POLICY IF EXISTS "Network admins manage network users" ON public.network_users;
DROP POLICY IF EXISTS "Users view own network membership" ON public.network_users;

-- Create security definer functions to check roles without recursion
CREATE OR REPLACE FUNCTION public.is_org_admin(p_user_id uuid, p_org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.org_users
    WHERE user_id = p_user_id
      AND organization_id = p_org_id
      AND role = 'org_admin'::org_role
  )
$$;

CREATE OR REPLACE FUNCTION public.is_network_admin(p_user_id uuid, p_network_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.network_users
    WHERE user_id = p_user_id
      AND network_id = p_network_id
      AND role = 'network_admin'
  )
$$;

-- Recreate policies using security definer functions to avoid recursion
CREATE POLICY "Org admins manage org users"
ON public.org_users
FOR ALL
USING (public.is_org_admin(auth.uid(), organization_id));

CREATE POLICY "Users view own org membership"
ON public.org_users
FOR SELECT
USING (user_id = auth.uid());

CREATE POLICY "Network admins manage network users"
ON public.network_users
FOR ALL
USING (public.is_network_admin(auth.uid(), network_id));

CREATE POLICY "Users view own network membership"
ON public.network_users
FOR SELECT
USING (user_id = auth.uid());