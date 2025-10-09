-- Plan Gating & Entitlements System

-- Plan tier enum
CREATE TYPE plan_tier AS ENUM ('free', 'basic', 'standard', 'advanced', 'starter', 'growth', 'enterprise', 'custom');

-- Plan definitions (catalog)
CREATE TABLE plan_definitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tier plan_tier NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  is_group_plan BOOLEAN DEFAULT false,
  monthly_price NUMERIC DEFAULT 0,
  yearly_price NUMERIC DEFAULT 0,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Plan entitlements (what each plan includes)
CREATE TABLE plan_entitlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_tier plan_tier NOT NULL,
  feature_key TEXT NOT NULL,
  limit_value INTEGER,
  is_enabled BOOLEAN DEFAULT true,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(plan_tier, feature_key)
);

-- Tenant plans (active subscriptions)
CREATE TABLE tenant_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  plan_tier plan_tier NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ,
  billing_cycle TEXT DEFAULT 'monthly',
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Contract overrides (custom plan modifications)
CREATE TABLE contract_overrides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  feature_key TEXT NOT NULL,
  override_value INTEGER,
  is_enabled BOOLEAN,
  reason TEXT,
  created_by UUID REFERENCES auth.users(id),
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(tenant_id, feature_key)
);

-- Indexes
CREATE INDEX idx_tenant_plans_tenant ON tenant_plans(tenant_id);
CREATE INDEX idx_tenant_plans_status ON tenant_plans(status);
CREATE INDEX idx_contract_overrides_tenant ON contract_overrides(tenant_id);
CREATE INDEX idx_plan_entitlements_tier ON plan_entitlements(plan_tier);

-- RLS Policies
ALTER TABLE plan_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE plan_entitlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE contract_overrides ENABLE ROW LEVEL SECURITY;

-- Anyone can view plan definitions (catalog)
CREATE POLICY "Anyone can view plan definitions"
ON plan_definitions FOR SELECT
USING (true);

-- Anyone can view plan entitlements
CREATE POLICY "Anyone can view plan entitlements"
ON plan_entitlements FOR SELECT
USING (true);

-- Users view their tenant's plan
CREATE POLICY "Users view own tenant plan"
ON tenant_plans FOR SELECT
USING (tenant_id = get_user_tenant(auth.uid()));

-- Admins manage tenant plans
CREATE POLICY "Admins manage tenant plans"
ON tenant_plans FOR ALL
USING (
  (tenant_id = get_user_tenant(auth.uid()) AND has_role(auth.uid(), 'admin'))
  OR has_role(auth.uid(), 'owner')
);

-- Admins view contract overrides
CREATE POLICY "Admins view contract overrides"
ON contract_overrides FOR SELECT
USING (
  (tenant_id = get_user_tenant(auth.uid()) AND has_role(auth.uid(), 'admin'))
  OR has_role(auth.uid(), 'owner')
);

-- Only owners manage contract overrides
CREATE POLICY "Owners manage contract overrides"
ON contract_overrides FOR ALL
USING (has_role(auth.uid(), 'owner'));

-- Seed plan definitions
INSERT INTO plan_definitions (tier, name, description, is_group_plan, monthly_price, yearly_price) VALUES
-- Standalone plans
('free', 'Free Plan', 'For setup & small pilots', false, 0, 0),
('basic', 'Basic (K-12)', 'Essential school management', false, 2500, 25000),
('standard', 'Standard (K-12/TVET/HE)', 'Advanced features & analytics', false, 5000, 50000),
('advanced', 'Advanced (Universities)', 'Enterprise features & integrations', false, 10000, 100000),
-- Group plans
('starter', 'Starter (Groups)', 'Up to 5 institutions', true, 15000, 150000),
('growth', 'Growth (Groups)', 'Up to 20 institutions', true, 40000, 400000),
('enterprise', 'Enterprise (Groups)', 'Unlimited institutions', true, 100000, 1000000),
('custom', 'Custom Plan', 'Tailored to your needs', false, 0, 0);

-- Seed plan entitlements (feature keys)
INSERT INTO plan_entitlements (plan_tier, feature_key, limit_value, is_enabled) VALUES
-- Free plan limits
('free', 'max_students', 200, true),
('free', 'max_admins', 1, true),
('free', 'departments', NULL, true),
('free', 'classes', NULL, true),
('free', 'announcements', NULL, true),
('free', 'assignments', NULL, true),
('free', 'csv_import', NULL, true),
('free', 'offline_packs', NULL, true),
('free', 'language_packs', 1, true),
('free', 'attendance', NULL, false),
('free', 'parent_portal', NULL, false),
('free', 'fee_invoices', NULL, false),
('free', 'payment_rails', 0, false),
('free', 'sms_notifications', NULL, false),
('free', 'whatsapp_connector', NULL, false),
('free', 'analytics', NULL, false),
('free', 'api_access', NULL, false),

-- Basic plan
('basic', 'max_students', NULL, true),
('basic', 'max_admins', NULL, true),
('basic', 'attendance', NULL, true),
('basic', 'parent_portal', NULL, true),
('basic', 'fee_invoices', NULL, true),
('basic', 'payment_rails', 1, true),
('basic', 'sms_notifications', NULL, true),
('basic', 'language_packs', 2, true),

-- Standard plan
('standard', 'max_students', NULL, true),
('standard', 'rubrics', NULL, true),
('standard', 'analytics', NULL, true),
('standard', 'payment_rails', 2, true),
('standard', 'whatsapp_connector', NULL, true),
('standard', 'sis_integration', NULL, true),
('standard', 'language_packs', 3, true),

-- Advanced plan
('advanced', 'max_students', NULL, true),
('advanced', 'lti_integration', NULL, true),
('advanced', 'sso', NULL, true),
('advanced', 'advanced_analytics', NULL, true),
('advanced', 'api_access', NULL, true),
('advanced', 'custom_reports', NULL, true),
('advanced', 'data_export', NULL, true),
('advanced', 'language_packs', NULL, true),

-- Group plans
('starter', 'max_institutions', 5, true),
('starter', 'cross_school_dashboards', NULL, true),
('starter', 'policy_templates', NULL, true),
('starter', 'centralized_billing', NULL, true),

('growth', 'max_institutions', 20, true),
('growth', 'delegated_admins', NULL, true),
('growth', 'bulk_onboarding', NULL, true),
('growth', 'multi_country', NULL, true),

('enterprise', 'max_institutions', NULL, true),
('enterprise', 'custom_integrations', NULL, true),
('enterprise', 'data_residency', NULL, true),
('enterprise', 'sla', NULL, true);

-- Function to get tenant entitlements (with overrides)
CREATE OR REPLACE FUNCTION get_tenant_entitlements(p_tenant_id UUID)
RETURNS TABLE(feature_key TEXT, limit_value INTEGER, is_enabled BOOLEAN)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_plan_tier plan_tier;
BEGIN
  -- Get current active plan
  SELECT tp.plan_tier INTO v_plan_tier
  FROM tenant_plans tp
  WHERE tp.tenant_id = p_tenant_id
    AND tp.status = 'active'
    AND (tp.expires_at IS NULL OR tp.expires_at > now())
  ORDER BY tp.started_at DESC
  LIMIT 1;

  -- Default to free if no plan
  IF v_plan_tier IS NULL THEN
    v_plan_tier := 'free';
  END IF;

  -- Return entitlements with overrides applied
  RETURN QUERY
  SELECT 
    COALESCE(co.feature_key, pe.feature_key) as feature_key,
    COALESCE(co.override_value, pe.limit_value) as limit_value,
    COALESCE(co.is_enabled, pe.is_enabled) as is_enabled
  FROM plan_entitlements pe
  LEFT JOIN contract_overrides co 
    ON co.tenant_id = p_tenant_id 
    AND co.feature_key = pe.feature_key
    AND (co.expires_at IS NULL OR co.expires_at > now())
  WHERE pe.plan_tier = v_plan_tier;
END;
$$;