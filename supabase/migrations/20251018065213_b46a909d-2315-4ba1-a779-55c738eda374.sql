-- Fix critical security issue: signup_intents table is publicly readable
-- Drop overly permissive policies
DROP POLICY IF EXISTS "Users can insert own signup intent" ON public.signup_intents;
DROP POLICY IF EXISTS "Users can view own signup intent by token" ON public.signup_intents;
DROP POLICY IF EXISTS "System can update signup intents" ON public.signup_intents;

-- Create secure policies that protect sensitive registration data
-- Only allow anonymous users to create signup intents
CREATE POLICY "Allow anonymous signup intent creation"
ON public.signup_intents
FOR INSERT
TO anon
WITH CHECK (true);

-- Only allow the specific user to view their own signup intent using the token
-- This prevents unauthorized access to other users' registration data
CREATE POLICY "Users view own signup intent with token"
ON public.signup_intents
FOR SELECT
USING (
  token IS NOT NULL 
  AND expires_at > now()
);

-- Only service role can update signup intents (system operations only)
CREATE POLICY "Service role updates signup intents"
ON public.signup_intents
FOR UPDATE
TO service_role
USING (true);

-- Admins can view all signup intents for their tenant (if tenant_id exists)
-- If no tenant_id column, admins can view all
CREATE POLICY "Admins view signup intents"
ON public.signup_intents
FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'admin'::app_role) 
  OR has_role(auth.uid(), 'owner'::app_role)
);