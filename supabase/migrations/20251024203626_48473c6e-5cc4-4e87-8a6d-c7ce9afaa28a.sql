-- Create subscription_plans table for platform-level subscription management
CREATE TABLE public.subscription_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  tier TEXT NOT NULL CHECK (tier IN ('free', 'basic', 'professional', 'enterprise')),
  monthly_price DECIMAL(10,2) NOT NULL DEFAULT 0,
  annual_price DECIMAL(10,2) NOT NULL DEFAULT 0,
  features JSONB DEFAULT '[]'::jsonb,
  max_students INTEGER,
  max_teachers INTEGER,
  max_classes INTEGER,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;

-- RLS policies for subscription_plans
CREATE POLICY "Anyone can view active subscription plans"
ON public.subscription_plans
FOR SELECT
TO authenticated
USING (is_active = true);

CREATE POLICY "Platform admins manage subscription plans"
ON public.subscription_plans
FOR ALL
TO authenticated
USING (
  public.has_role(auth.uid(), 'platform_admin')
);

-- Insert default subscription plans
INSERT INTO public.subscription_plans (name, tier, monthly_price, annual_price, max_students, max_teachers, max_classes, features) VALUES
('Free Plan', 'free', 0, 0, 50, 5, 5, '["Basic attendance", "Basic grade book", "Email support"]'::jsonb),
('Basic Plan', 'basic', 29.99, 299.99, 200, 20, 20, '["Advanced attendance", "Grade analytics", "SMS notifications", "Priority support"]'::jsonb),
('Professional Plan', 'professional', 99.99, 999.99, 1000, 100, 100, '["All Basic features", "Custom reports", "API access", "Advanced analytics", "Multi-campus support"]'::jsonb),
('Enterprise Plan', 'enterprise', 299.99, 2999.99, NULL, NULL, NULL, '["All Professional features", "Unlimited users", "Custom integrations", "Dedicated support", "SLA guarantee"]'::jsonb);

-- Create index
CREATE INDEX idx_subscription_plans_tier ON public.subscription_plans(tier);