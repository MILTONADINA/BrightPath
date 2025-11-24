-- Fix impersonation_sessions table schema
ALTER TABLE public.impersonation_sessions
  DROP COLUMN IF EXISTS impersonator_id,
  ADD COLUMN IF NOT EXISTS admin_user_id UUID REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS target_tenant_id UUID REFERENCES public.tenants(id),
  ADD COLUMN IF NOT EXISTS target_user_id UUID REFERENCES auth.users(id);

-- Fix security_audit_log table schema to allow nullable user_id
ALTER TABLE public.security_audit_log
  ALTER COLUMN user_id DROP NOT NULL;

-- Add missing columns to subscription_plans
ALTER TABLE public.subscription_plans
  ADD COLUMN IF NOT EXISTS plan_name TEXT,
  ADD COLUMN IF NOT EXISTS plan_tier TEXT,
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id);

-- Create index on subscription_plans.tenant_id
CREATE INDEX IF NOT EXISTS idx_subscription_plans_tenant_id ON public.subscription_plans(tenant_id);

-- Update RLS policies for subscription_plans to include tenant_id checks
DROP POLICY IF EXISTS "Users can view subscription plans" ON public.subscription_plans;
CREATE POLICY "Users can view subscription plans" 
  ON public.subscription_plans 
  FOR SELECT 
  USING (tenant_id IS NULL OR tenant_id = public.get_user_tenant(auth.uid()));