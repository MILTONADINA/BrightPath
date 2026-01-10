-- Create plan_templates table for custom plan configurations
-- This table stores plan templates with features, pricing, and parameters
-- Used by Index.tsx, PlanTemplatesTab.tsx, PlanSettings.tsx, RequestsTab.tsx, UsageOverageManager.tsx

CREATE TABLE IF NOT EXISTS public.plan_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'draft', 'archived', 'deprecated')),
  
  -- Features configuration as JSONB (flexible feature flags)
  -- Example: { "students": "Up to 500 students", "staff": "Up to 50 staff", "sms": true }
  features JSONB DEFAULT '{}'::jsonb,
  
  -- Parameters for limits and thresholds
  -- Example: { "max_students": 500, "max_staff": 50, "sms_limit": 1000 }
  parameters JSONB DEFAULT '{}'::jsonb,
  
  -- Pricing configuration
  -- Example: { "base_monthly": 2999, "base_yearly": 29990, "currency": "KES" }
  pricing JSONB DEFAULT '{"base_monthly": 0, "base_yearly": 0, "currency": "KES"}'::jsonb,
  
  -- Metadata for extensibility
  metadata JSONB DEFAULT '{}'::jsonb,
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Add RLS
ALTER TABLE public.plan_templates ENABLE ROW LEVEL SECURITY;

-- Anyone can read active plan templates (public pricing page)
CREATE POLICY "plan_templates_read_public"
  ON public.plan_templates FOR SELECT
  USING (status = 'active');

-- Authenticated users can read all templates (for dashboard views)
CREATE POLICY "plan_templates_read_authenticated"
  ON public.plan_templates FOR SELECT
  TO authenticated
  USING (true);

-- Only service role can modify templates
CREATE POLICY "plan_templates_modify_service_role"
  ON public.plan_templates FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_plan_templates_status ON public.plan_templates(status);
CREATE INDEX IF NOT EXISTS idx_plan_templates_name ON public.plan_templates(name);
CREATE INDEX IF NOT EXISTS idx_plan_templates_pricing ON public.plan_templates USING gin(pricing);

-- Add updated_at trigger
CREATE TRIGGER update_plan_templates_updated_at
  BEFORE UPDATE ON public.plan_templates
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default plan templates matching the UI expectations
INSERT INTO public.plan_templates (name, status, version, features, parameters, pricing) VALUES
(
  'Free',
  'active',
  1,
  '{"students": "Up to 50 students", "staff": "Up to 10 staff", "attendance": "Basic attendance tracking", "invoices": "Basic invoice creation", "email": "Email communication (500/month)", "storage": "5GB storage", "analytics": "Basic analytics"}'::jsonb,
  '{"max_students": 50, "max_staff": 10, "storage_gb": 5, "email_limit": 500}'::jsonb,
  '{"base_monthly": 0, "base_yearly": 0, "currency": "KES"}'::jsonb
),
(
  'Basic',
  'active',
  1,
  '{"students": "Up to 500 students", "staff": "Up to 50 staff", "attendance": "Full attendance with reports", "invoices": "Full invoice management", "sms": "SMS communication (500/month)", "payments": "M-Pesa/Airtel/MTN integration", "storage": "20GB storage", "analytics": "Attendance & finance reports"}'::jsonb,
  '{"max_students": 500, "max_staff": 50, "storage_gb": 20, "sms_limit": 500}'::jsonb,
  '{"base_monthly": 2999, "base_yearly": 29990, "currency": "KES"}'::jsonb
),
(
  'Pro',
  'active',
  1,
  '{"students": "Up to 2,000 students", "staff": "Up to 200 staff", "attendance": "Advanced attendance analytics", "invoices": "Full financial management", "sms": "Unlimited SMS", "whatsapp": "WhatsApp integration", "payments": "All payment methods", "storage": "100GB storage", "analytics": "Advanced analytics & trends", "reports": "Report card generation", "timetable": "Timetable management", "library": "Library & inventory modules"}'::jsonb,
  '{"max_students": 2000, "max_staff": 200, "storage_gb": 100, "sms_limit": -1}'::jsonb,
  '{"base_monthly": 7999, "base_yearly": 79990, "currency": "KES"}'::jsonb
),
(
  'Enterprise',
  'active',
  1,
  '{"students": "Unlimited students", "staff": "Unlimited staff", "attendance": "All attendance features", "invoices": "Full financial suite", "sms": "Unlimited SMS", "whatsapp": "WhatsApp integration", "payments": "All payment methods", "storage": "500GB+ storage", "analytics": "Full analytics suite", "reports": "Custom report types", "integrations": "Custom integrations & APIs", "support": "24/7 phone support", "security": "Advanced security features"}'::jsonb,
  '{"max_students": -1, "max_staff": -1, "storage_gb": 500, "sms_limit": -1}'::jsonb,
  '{"base_monthly": 14999, "base_yearly": 149990, "currency": "KES"}'::jsonb
)
ON CONFLICT DO NOTHING;

-- Add comment for documentation
COMMENT ON TABLE public.plan_templates IS 'Stores subscription plan templates with features, pricing, and configuration parameters. Used by the landing page pricing section and admin plan management.';
