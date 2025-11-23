-- Fix subscription_plans and continue schema alignment

-- 1. Drop and recreate subscription_plans properly
DROP TABLE IF EXISTS public.subscription_plans CASCADE;

CREATE TABLE public.subscription_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  plan_name TEXT NOT NULL,
  plan_tier TEXT NOT NULL,
  billing_cycle TEXT NOT NULL DEFAULT 'monthly',
  price NUMERIC NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'USD',
  features JSONB DEFAULT '[]'::jsonb,
  limits JSONB DEFAULT '{}'::jsonb,
  is_active BOOLEAN DEFAULT true,
  trial_days INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_subscription_plans_tenant ON public.subscription_plans(tenant_id);
CREATE INDEX idx_subscription_plans_active ON public.subscription_plans(tenant_id, is_active);

ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view subscription plans in their tenant"
  ON public.subscription_plans FOR SELECT
  USING (tenant_id = public.get_user_tenant(auth.uid()));

CREATE POLICY "Admins manage subscription plans"
  ON public.subscription_plans FOR ALL
  USING (
    tenant_id = public.get_user_tenant(auth.uid()) AND
    (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'owner'::public.app_role))
  );

-- 2. Add expires_at to impersonation_sessions
ALTER TABLE public.impersonation_sessions 
ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;

-- 3. Add role column to profiles
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS role TEXT;

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);

-- 4. Create security_audit_log table
DROP TABLE IF EXISTS public.security_audit_log CASCADE;

CREATE TABLE public.security_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info',
  description TEXT NOT NULL,
  metadata JSONB DEFAULT '{}'::jsonb,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_security_audit_log_tenant ON public.security_audit_log(tenant_id);
CREATE INDEX idx_security_audit_log_user ON public.security_audit_log(user_id);
CREATE INDEX idx_security_audit_log_event_type ON public.security_audit_log(event_type);
CREATE INDEX idx_security_audit_log_created_at ON public.security_audit_log(created_at DESC);

ALTER TABLE public.security_audit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins view security audit logs"
  ON public.security_audit_log FOR SELECT
  USING (
    tenant_id = public.get_user_tenant(auth.uid()) AND
    (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'owner'::public.app_role))
  );

CREATE POLICY "System inserts security audit logs"
  ON public.security_audit_log FOR INSERT
  WITH CHECK (true);

-- 5. Create otp_verifications table
DROP TABLE IF EXISTS public.otp_verifications CASCADE;

CREATE TABLE public.otp_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone_number TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  attempts INTEGER DEFAULT 0,
  verified BOOLEAN DEFAULT false,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  verified_at TIMESTAMPTZ
);

CREATE INDEX idx_otp_verifications_phone ON public.otp_verifications(phone_number);
CREATE INDEX idx_otp_verifications_expires ON public.otp_verifications(expires_at);

ALTER TABLE public.otp_verifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can insert OTP verifications"
  ON public.otp_verifications FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Users can manage OTP verifications"
  ON public.otp_verifications FOR ALL
  USING (true);

-- 6. Create username_identities table
DROP TABLE IF EXISTS public.username_identities CASCADE;

CREATE TABLE public.username_identities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT NOT NULL UNIQUE,
  canonical_username TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_username_identities_user ON public.username_identities(user_id);
CREATE INDEX idx_username_identities_canonical ON public.username_identities(canonical_username);

ALTER TABLE public.username_identities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own username identities"
  ON public.username_identities FOR ALL
  USING (user_id = auth.uid());

-- 7. Add updated_at trigger
DROP TRIGGER IF EXISTS set_subscription_plans_updated_at ON public.subscription_plans;
CREATE TRIGGER set_subscription_plans_updated_at
  BEFORE UPDATE ON public.subscription_plans
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();