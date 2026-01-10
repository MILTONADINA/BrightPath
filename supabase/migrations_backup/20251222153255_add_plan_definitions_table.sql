-- Create plan_definitions table
CREATE TABLE IF NOT EXISTS public.plan_definitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  tier TEXT NOT NULL UNIQUE, -- 'free', 'basic', 'standard', 'premium', 'enterprise'
  monthly_price DECIMAL(10,2) NOT NULL DEFAULT 0,
  yearly_price DECIMAL(10,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active', -- 'active', 'deprecated', 'archived'
  version INTEGER NOT NULL DEFAULT 1,
  features JSONB DEFAULT '{}',
  limits JSONB DEFAULT '{}',
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create plan_entitlements table (for feature flags per tier)
CREATE TABLE IF NOT EXISTS public.plan_entitlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_tier TEXT NOT NULL REFERENCES public.plan_definitions(tier) ON DELETE CASCADE,
  feature_key TEXT NOT NULL,
  is_enabled BOOLEAN NOT NULL DEFAULT true,
  limit_value INTEGER,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(plan_tier, feature_key)
);

-- Add RLS policies
ALTER TABLE public.plan_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plan_entitlements ENABLE ROW LEVEL SECURITY;

-- Anyone authenticated can read plans
CREATE POLICY "Anyone can read plan definitions"
  ON public.plan_definitions FOR SELECT
  USING (true);

CREATE POLICY "Anyone can read plan entitlements"
  ON public.plan_entitlements FOR SELECT
  USING (true);

-- Only service role can modify
CREATE POLICY "Only service role can modify plans"
  ON public.plan_definitions FOR ALL
  USING (auth.role() = 'service_role');

CREATE POLICY "Only service role can modify entitlements"
  ON public.plan_entitlements FOR ALL
  USING (auth.role() = 'service_role');

-- Insert default plan definitions
INSERT INTO public.plan_definitions (tier, name, description, monthly_price, yearly_price, status) VALUES
('free', 'Free', 'Perfect for trying out the platform', 0, 0, 'active'),
('basic', 'Basic', 'Essential features for small schools', 2999, 29990, 'active'),
('standard', 'Standard', 'Complete solution for growing schools', 7999, 79990, 'active'),
('premium', 'Premium', 'Advanced features for established schools', 14999, 149990, 'active'),
('enterprise', 'Enterprise', 'Full-featured plan for large institutions', 29999, 299990, 'active')
ON CONFLICT (tier) DO NOTHING;

-- Insert default entitlements
-- Free tier
INSERT INTO public.plan_entitlements (plan_tier, feature_key, is_enabled, limit_value, description) VALUES
('free', 'student_management', true, 50, 'Up to 50 students'),
('free', 'staff_management', true, 5, 'Up to 5 staff'),
('free', 'basic_analytics', true, NULL, 'Basic analytics'),
('free', 'fee_management', false, NULL, 'Fee management disabled')
ON CONFLICT (plan_tier, feature_key) DO NOTHING;

-- Basic tier
INSERT INTO public.plan_entitlements (plan_tier, feature_key, is_enabled, limit_value, description) VALUES
('basic', 'student_management', true, 200, 'Up to 200 students'),
('basic', 'staff_management', true, 20, 'Up to 20 staff'),
('basic', 'fee_management', true, NULL, 'Full fee management'),
('basic', 'basic_analytics', true, NULL, 'Basic analytics'),
('basic', 'sms_notifications', true, 500, '500 SMS per month')
ON CONFLICT (plan_tier, feature_key) DO NOTHING;

-- Standard tier
INSERT INTO public.plan_entitlements (plan_tier, feature_key, is_enabled, limit_value, description) VALUES
('standard', 'student_management', true, 1000, 'Up to 1000 students'),
('standard', 'staff_management', true, 100, 'Up to 100 staff'),
('standard', 'fee_management', true, NULL, 'Full fee management'),
('standard', 'advanced_analytics', true, NULL, 'Advanced analytics'),
('standard', 'sms_notifications', true, 2000, '2000 SMS per month'),
('standard', 'parent_portal', true, NULL, 'Parent portal access'),
('standard', 'report_cards', true, NULL, 'Digital report cards')
ON CONFLICT (plan_tier, feature_key) DO NOTHING;

-- Premium tier
INSERT INTO public.plan_entitlements (plan_tier, feature_key, is_enabled, limit_value, description) VALUES
('premium', 'student_management', true, -1, 'Unlimited students'),
('premium', 'staff_management', true, -1, 'Unlimited staff'),
('premium', 'fee_management', true, NULL, 'Full fee management'),
('premium', 'advanced_analytics', true, NULL, 'Advanced analytics'),
('premium', 'sms_notifications', true, 10000, '10,000 SMS per month'),
('premium', 'parent_portal', true, NULL, 'Parent portal access'),
('premium', 'report_cards', true, NULL, 'Digital report cards'),
('premium', 'lms_integration', true, NULL, 'LMS integration'),
('premium', 'api_access', true, NULL, 'API access')
ON CONFLICT (plan_tier, feature_key) DO NOTHING;

-- Enterprise tier
INSERT INTO public.plan_entitlements (plan_tier, feature_key, is_enabled, limit_value, description) VALUES
('enterprise', 'student_management', true, -1, 'Unlimited students'),
('enterprise', 'staff_management', true, -1, 'Unlimited staff'),
('enterprise', 'fee_management', true, NULL, 'Full fee management'),
('enterprise', 'advanced_analytics', true, NULL, 'Advanced analytics'),
('enterprise', 'sms_notifications', true, -1, 'Unlimited SMS'),
('enterprise', 'parent_portal', true, NULL, 'Parent portal access'),
('enterprise', 'report_cards', true, NULL, 'Digital report cards'),
('enterprise', 'lms_integration', true, NULL, 'LMS integration'),
('enterprise', 'api_access', true, NULL, 'Full API access'),
('enterprise', 'white_label', true, NULL, 'White label branding'),
('enterprise', 'custom_integrations', true, NULL, 'Custom integrations'),
('enterprise', 'dedicated_support', true, NULL, 'Dedicated support')
ON CONFLICT (plan_tier, feature_key) DO NOTHING;

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_plan_definitions_tier ON public.plan_definitions(tier);
CREATE INDEX IF NOT EXISTS idx_plan_definitions_status ON public.plan_definitions(status);
CREATE INDEX IF NOT EXISTS idx_plan_entitlements_tier ON public.plan_entitlements(plan_tier);
CREATE INDEX IF NOT EXISTS idx_plan_entitlements_feature ON public.plan_entitlements(feature_key);

-- Add updated_at trigger
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_plan_definitions_updated_at
  BEFORE UPDATE ON public.plan_definitions
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_plan_entitlements_updated_at
  BEFORE UPDATE ON public.plan_entitlements
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
