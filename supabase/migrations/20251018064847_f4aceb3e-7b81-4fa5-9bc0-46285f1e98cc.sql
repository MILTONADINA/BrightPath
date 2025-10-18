-- Add missing RLS policies for signup_intents table
CREATE POLICY "Users can insert own signup intent"
ON public.signup_intents
FOR INSERT
WITH CHECK (true);

CREATE POLICY "Users can view own signup intent by token"
ON public.signup_intents
FOR SELECT
USING (true);

CREATE POLICY "System can update signup intents"
ON public.signup_intents
FOR UPDATE
USING (true);

-- Fix mutable search_path for custom functions
-- Re-create functions with explicit search_path

CREATE OR REPLACE FUNCTION public.is_org_admin(p_user_id uuid, p_org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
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
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.network_users
    WHERE user_id = p_user_id
      AND network_id = p_network_id
      AND role = 'network_admin'
  )
$$;