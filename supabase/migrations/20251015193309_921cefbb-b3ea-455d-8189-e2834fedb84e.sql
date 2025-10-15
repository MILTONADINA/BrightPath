-- ========================================
-- PHASE 1: DATABASE FOUNDATION
-- Platform schema, Networks, Consents, Feature Flags
-- ========================================

-- Create platform schema for business-only data
CREATE SCHEMA IF NOT EXISTS platform;

-- ========================================
-- PLATFORM SCHEMA TABLES
-- ========================================

-- Platform administrators (business/vendor side only)
CREATE TABLE platform.platform_admins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id),
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_login_at TIMESTAMPTZ,
  UNIQUE(user_id)
);

-- Tenant registry (directory of all tenants)
CREATE TABLE platform.tenants_registry (
  id UUID PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  schema_name TEXT UNIQUE, -- e.g., 'school_uuid'
  isolation_type TEXT NOT NULL DEFAULT 'shared' CHECK (isolation_type IN ('shared', 'per_schema', 'per_database')),
  migrated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  metadata JSONB DEFAULT '{}'::jsonb
);

-- Feature flags (runtime toggles)
CREATE TABLE platform.feature_flags (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT 'false'::jsonb,
  description TEXT,
  updated_by UUID REFERENCES platform.platform_admins(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  notes TEXT
);

-- Plan catalog (business-managed plans)
CREATE TABLE platform.plan_catalog (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  tier TEXT NOT NULL, -- 'free', 'basic', 'standard', 'advanced', 'starter', 'growth', 'enterprise', 'custom'
  is_group_plan BOOLEAN NOT NULL DEFAULT false,
  monthly_price NUMERIC(10,2),
  annual_price NUMERIC(10,2),
  features JSONB NOT NULL DEFAULT '{}'::jsonb,
  parameters JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Entitlements (what each plan allows)
CREATE TABLE platform.entitlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id UUID NOT NULL REFERENCES platform.plan_catalog(id) ON DELETE CASCADE,
  feature_key TEXT NOT NULL,
  is_enabled BOOLEAN NOT NULL DEFAULT false,
  limit_value INTEGER,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(plan_id, feature_key)
);

-- Webhook health tracking
CREATE TABLE platform.webhook_health (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
  provider TEXT NOT NULL, -- 'mpesa', 'mtn_momo', etc.
  endpoint_url TEXT NOT NULL,
  last_success_at TIMESTAMPTZ,
  last_failure_at TIMESTAMPTZ,
  failure_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'unknown' CHECK (status IN ('healthy', 'degraded', 'failed', 'unknown')),
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Usage aggregates (for analytics - no PII)
CREATE TABLE platform.usage_aggregates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  metric_name TEXT NOT NULL, -- 'active_students', 'messages_sent', etc.
  metric_value NUMERIC NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(tenant_id, date, metric_name)
);

-- ========================================
-- NETWORKS (GROUP OF SCHOOLS)
-- ========================================

CREATE TABLE public.networks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  billing_contact_name TEXT,
  billing_contact_email TEXT,
  billing_contact_phone TEXT,
  billing_address TEXT,
  tax_id TEXT,
  invoice_cadence TEXT NOT NULL DEFAULT 'monthly' CHECK (invoice_cadence IN ('monthly', 'quarterly', 'annual')),
  currency TEXT NOT NULL DEFAULT 'KES',
  plan_id UUID REFERENCES platform.plan_catalog(id),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'cancelled')),
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  metadata JSONB DEFAULT '{}'::jsonb
);

CREATE TABLE public.network_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  network_id UUID NOT NULL REFERENCES public.networks(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'billing_admin', 'support')),
  added_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(network_id, user_id, role)
);

-- Add network_id to institutions (nullable for standalone schools)
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS network_id UUID REFERENCES public.networks(id) ON DELETE SET NULL;

-- ========================================
-- MESSAGING CONSENTS
-- ========================================

CREATE TABLE public.consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'sms', 'email')),
  opted_in BOOLEAN NOT NULL DEFAULT false,
  opted_in_at TIMESTAMPTZ,
  opted_out_at TIMESTAMPTZ,
  source TEXT, -- 'signup', 'settings', 'portal', etc.
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, tenant_id, channel)
);

-- ========================================
-- INDEXES
-- ========================================

CREATE INDEX idx_tenants_registry_schema ON platform.tenants_registry(schema_name);
CREATE INDEX idx_tenants_registry_isolation ON platform.tenants_registry(isolation_type);
CREATE INDEX idx_feature_flags_key ON platform.feature_flags(key);
CREATE INDEX idx_plan_catalog_tier ON platform.plan_catalog(tier, is_active);
CREATE INDEX idx_entitlements_plan ON platform.entitlements(plan_id);
CREATE INDEX idx_webhook_health_tenant ON platform.webhook_health(tenant_id);
CREATE INDEX idx_webhook_health_status ON platform.webhook_health(status);
CREATE INDEX idx_usage_aggregates_tenant_date ON platform.usage_aggregates(tenant_id, date);
CREATE INDEX idx_networks_status ON public.networks(status);
CREATE INDEX idx_network_users_network ON public.network_users(network_id);
CREATE INDEX idx_network_users_user ON public.network_users(user_id);
CREATE INDEX idx_tenants_network ON public.tenants(network_id);
CREATE INDEX idx_consents_user_channel ON public.consents(user_id, channel);
CREATE INDEX idx_consents_tenant ON public.consents(tenant_id);

-- ========================================
-- RLS POLICIES - PLATFORM SCHEMA
-- ========================================

ALTER TABLE platform.platform_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform.tenants_registry ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform.feature_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform.plan_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform.entitlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform.webhook_health ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform.usage_aggregates ENABLE ROW LEVEL SECURITY;

-- Platform admins manage all platform tables
CREATE POLICY "Platform admins full access"
ON platform.platform_admins
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM platform.platform_admins pa
    WHERE pa.user_id = auth.uid() AND pa.is_active = true
  )
);

CREATE POLICY "Platform admins view tenants"
ON platform.tenants_registry
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM platform.platform_admins pa
    WHERE pa.user_id = auth.uid() AND pa.is_active = true
  )
);

CREATE POLICY "Platform admins manage feature flags"
ON platform.feature_flags
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM platform.platform_admins pa
    WHERE pa.user_id = auth.uid() AND pa.is_active = true
  )
);

CREATE POLICY "Platform admins manage plans"
ON platform.plan_catalog
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM platform.platform_admins pa
    WHERE pa.user_id = auth.uid() AND pa.is_active = true
  )
);

CREATE POLICY "Users view active plans"
ON platform.plan_catalog
FOR SELECT
USING (is_active = true);

CREATE POLICY "Platform admins manage entitlements"
ON platform.entitlements
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM platform.platform_admins pa
    WHERE pa.user_id = auth.uid() AND pa.is_active = true
  )
);

CREATE POLICY "Platform admins view webhook health"
ON platform.webhook_health
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM platform.platform_admins pa
    WHERE pa.user_id = auth.uid() AND pa.is_active = true
  )
);

CREATE POLICY "Platform admins view usage aggregates"
ON platform.usage_aggregates
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM platform.platform_admins pa
    WHERE pa.user_id = auth.uid() AND pa.is_active = true
  )
);

-- ========================================
-- RLS POLICIES - PUBLIC SCHEMA (NETWORKS & CONSENTS)
-- ========================================

ALTER TABLE public.networks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.network_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consents ENABLE ROW LEVEL SECURITY;

-- Network owners manage their network
CREATE POLICY "Network owners manage networks"
ON public.networks
FOR ALL
USING (
  id IN (
    SELECT network_id FROM public.network_users
    WHERE user_id = auth.uid() AND role = 'owner'
  )
);

-- Platform admins view all networks
CREATE POLICY "Platform admins view networks"
ON public.networks
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM platform.platform_admins pa
    WHERE pa.user_id = auth.uid() AND pa.is_active = true
  )
);

-- Network users manage their network memberships
CREATE POLICY "Network users view own memberships"
ON public.network_users
FOR SELECT
USING (user_id = auth.uid() OR network_id IN (
  SELECT network_id FROM public.network_users
  WHERE user_id = auth.uid() AND role = 'owner'
));

CREATE POLICY "Network owners manage memberships"
ON public.network_users
FOR ALL
USING (
  network_id IN (
    SELECT network_id FROM public.network_users
    WHERE user_id = auth.uid() AND role = 'owner'
  )
);

-- Users manage their own consents
CREATE POLICY "Users manage own consents"
ON public.consents
FOR ALL
USING (user_id = auth.uid());

-- Admins view consents in their tenant
CREATE POLICY "Admins view tenant consents"
ON public.consents
FOR SELECT
USING (
  tenant_id = get_user_tenant(auth.uid()) AND
  (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'principal'::app_role))
);

-- ========================================
-- SEED DEFAULT FEATURE FLAGS
-- ========================================

INSERT INTO platform.feature_flags (key, value, description) VALUES
  ('per_schema_isolation', 'true'::jsonb, 'Enable per-schema tenant isolation for new tenants'),
  ('entitlements_v1', 'false'::jsonb, 'Enable entitlements service checks'),
  ('otp_signup', 'false'::jsonb, 'Enable phone OTP signup flow'),
  ('platform_console', 'false'::jsonb, 'Enable Platform Console for platform admins'),
  ('networks_flow', 'false'::jsonb, 'Enable Group Owner (Networks) flow'),
  ('payments_skeleton', 'false'::jsonb, 'Enable payments provider abstraction'),
  ('consents_enforcement', 'false'::jsonb, 'Enforce messaging consent checks'),
  ('payments_webhooks', 'false'::jsonb, 'Enable payment webhook handling'),
  ('offline_packs', 'false'::jsonb, 'Enable offline content packs'),
  ('analytics_kpis', 'false'::jsonb, 'Enable enhanced analytics dashboards'),
  ('multilingual_packs', 'false'::jsonb, 'Enable multilingual content packs')
ON CONFLICT (key) DO NOTHING;

-- ========================================
-- SEED DEFAULT PLANS
-- ========================================

INSERT INTO platform.plan_catalog (name, display_name, tier, is_group_plan, monthly_price, annual_price, features, parameters) VALUES
  ('free', 'Free', 'free', false, 0, 0, 
   '{"in_app_messaging": true, "email_messaging": true, "assignments": true, "basic_grading": true, "manual_fees": true, "csv_import": true, "offline_reading": true}'::jsonb,
   '{"max_students": 200, "language_packs": 1}'::jsonb),
  ('basic', 'Basic', 'basic', false, 2500, 25000,
   '{"attendance": true, "parent_portal": true, "receipt_verification": true, "sms_messaging": true}'::jsonb,
   '{"max_students": 500, "payment_rails": 1, "language_packs": 2}'::jsonb),
  ('standard', 'Standard', 'standard', false, 5000, 50000,
   '{"rubrics": true, "analytics_light": true, "whatsapp_messaging": true, "sis_integration": true}'::jsonb,
   '{"max_students": 2000, "payment_rails": 2, "language_packs": 3}'::jsonb),
  ('advanced', 'Advanced', 'advanced', false, 10000, 100000,
   '{"lti_integration": true, "sso": true, "advanced_analytics": true, "api_access": true, "custom_reports": true}'::jsonb,
   '{"max_students": null, "language_packs": null}'::jsonb),
  ('group_starter', 'Group Starter', 'starter', true, 15000, 150000,
   '{"centralized_billing": true, "policy_templates": true, "network_rollups": true}'::jsonb,
   '{"max_schools": 5, "max_students_per_school": 1000}'::jsonb),
  ('group_growth', 'Group Growth', 'growth', true, 30000, 300000,
   '{"centralized_billing": true, "policy_templates": true, "network_rollups": true, "priority_support": true}'::jsonb,
   '{"max_schools": 20, "max_students_per_school": 2000}'::jsonb),
  ('group_enterprise', 'Group Enterprise', 'enterprise', true, null, null,
   '{"centralized_billing": true, "policy_templates": true, "network_rollups": true, "dedicated_support": true, "custom_features": true}'::jsonb,
   '{"max_schools": null, "max_students_per_school": null}'::jsonb)
ON CONFLICT (name) DO NOTHING;

-- ========================================
-- TRIGGERS
-- ========================================

CREATE OR REPLACE FUNCTION platform.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_tenants_registry_updated_at
BEFORE UPDATE ON platform.tenants_registry
FOR EACH ROW EXECUTE FUNCTION platform.update_updated_at_column();

CREATE TRIGGER update_feature_flags_updated_at
BEFORE UPDATE ON platform.feature_flags
FOR EACH ROW EXECUTE FUNCTION platform.update_updated_at_column();

CREATE TRIGGER update_plan_catalog_updated_at
BEFORE UPDATE ON platform.plan_catalog
FOR EACH ROW EXECUTE FUNCTION platform.update_updated_at_column();

CREATE TRIGGER update_networks_updated_at
BEFORE UPDATE ON public.networks
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_consents_updated_at
BEFORE UPDATE ON public.consents
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_webhook_health_updated_at
BEFORE UPDATE ON platform.webhook_health
FOR EACH ROW EXECUTE FUNCTION platform.update_updated_at_column();