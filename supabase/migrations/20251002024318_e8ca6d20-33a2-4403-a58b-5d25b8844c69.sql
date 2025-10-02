-- =====================================================
-- PHASE A: FOUNDATION MIGRATIONS
-- Organizations layer, plan templates, usage tracking
-- =====================================================

-- 1. CREATE ENUMS
CREATE TYPE public.institution_level AS ENUM ('primary', 'secondary', 'tvet', 'university');
CREATE TYPE public.plan_status AS ENUM ('active', 'archived', 'draft');
CREATE TYPE public.subscription_status AS ENUM ('active', 'cancelled', 'suspended', 'trial');
CREATE TYPE public.billing_cadence AS ENUM ('monthly', 'annual');
CREATE TYPE public.org_role AS ENUM ('org_admin', 'org_billing');
CREATE TYPE public.request_status AS ENUM ('pending', 'approved', 'rejected', 'cancelled');
CREATE TYPE public.feature_type AS ENUM ('capability', 'parameter', 'addon');
CREATE TYPE public.pricing_rule_type AS ENUM ('multi_school', 'annual_prepay', 'institution_multiplier', 'custom');

-- 2. CREATE ORGANIZATIONS TABLE (parent of tenants)
CREATE TABLE public.organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  billing_contact_email TEXT,
  billing_contact_phone TEXT,
  currency TEXT NOT NULL DEFAULT 'KES',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. MODIFY TENANTS TABLE (add org link + new fields)
ALTER TABLE public.tenants 
  ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS institution_level institution_level DEFAULT 'secondary'::institution_level,
  ADD COLUMN IF NOT EXISTS region TEXT DEFAULT 'af-south-1',
  ADD COLUMN IF NOT EXISTS custom_domain TEXT;

-- Backfill: create default org for each existing tenant
INSERT INTO public.organizations (name, currency, created_at)
SELECT name, currency, created_at 
FROM public.tenants
WHERE organization_id IS NULL;

-- Link tenants to their new orgs (one-to-one for existing data)
UPDATE public.tenants t
SET organization_id = o.id
FROM public.organizations o
WHERE t.organization_id IS NULL 
  AND t.name = o.name 
  AND t.currency = o.currency;

-- Now make organization_id required
ALTER TABLE public.tenants 
  ALTER COLUMN organization_id SET NOT NULL;

-- 4. ORG-LEVEL USERS
CREATE TABLE public.org_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role org_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(organization_id, user_id, role)
);

-- 5. PLAN TEMPLATES (reusable blueprints)
CREATE TABLE public.plan_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  status plan_status NOT NULL DEFAULT 'draft'::plan_status,
  features JSONB NOT NULL DEFAULT '{}'::jsonb, -- {feature_key: enabled}
  parameters JSONB NOT NULL DEFAULT '{}'::jsonb, -- {param_key: value}
  pricing JSONB NOT NULL DEFAULT '{}'::jsonb, -- {base, feature_prices, param_tiers}
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(name, version)
);

-- 6. PLAN INSTANCES (immutable snapshots for customers)
CREATE TABLE public.plan_instances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
  template_id UUID REFERENCES public.plan_templates(id),
  template_snapshot JSONB NOT NULL, -- full copy at time of assignment
  status subscription_status NOT NULL DEFAULT 'trial'::subscription_status,
  cadence billing_cadence NOT NULL DEFAULT 'monthly'::billing_cadence,
  monthly_price NUMERIC(10,2) NOT NULL,
  annual_price NUMERIC(10,2),
  effective_date DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. FEATURE CATALOG (what can be sold)
CREATE TABLE public.feature_catalog (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  feature_type feature_type NOT NULL DEFAULT 'capability'::feature_type,
  dependencies TEXT[], -- array of feature keys this depends on
  base_price NUMERIC(10,2) DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. PARAMETER CATALOG (capacity limits)
CREATE TABLE public.parameter_catalog (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  unit TEXT, -- 'seats', 'GB', 'messages', 'calls'
  pricing_tiers JSONB, -- [{min: 0, max: 500, price_per_unit: 1}, ...]
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. ADDON CATALOG
CREATE TABLE public.addon_catalog (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  unit TEXT,
  price NUMERIC(10,2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 10. TENANT FEATURE OVERRIDES (per-tenant tweaks)
CREATE TABLE public.tenant_feature_overrides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  feature_key TEXT NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT true,
  parameter_value JSONB, -- for param overrides
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(tenant_id, feature_key)
);

-- 11. SUBSCRIPTION INVOICES (SaaS billing, separate from student fees)
CREATE TABLE public.subscription_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  invoice_number TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'draft',
  total_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'KES',
  billing_period_start DATE NOT NULL,
  billing_period_end DATE NOT NULL,
  due_date DATE,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.subscription_line_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID NOT NULL REFERENCES public.subscription_invoices(id) ON DELETE CASCADE,
  tenant_id UUID REFERENCES public.tenants(id),
  description TEXT NOT NULL,
  category TEXT NOT NULL, -- 'base', 'feature', 'parameter', 'addon', 'discount'
  quantity NUMERIC(10,2) DEFAULT 1,
  unit_price NUMERIC(10,2) NOT NULL,
  amount NUMERIC(10,2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 12. USAGE EVENTS (append-only source of truth)
CREATE TABLE public.usage_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL, -- 'seat_change', 'sms_sent', 'storage_bytes', 'api_call'
  quantity NUMERIC(10,2) NOT NULL DEFAULT 1,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 13. USAGE SNAPSHOTS (daily rollups for fast queries)
CREATE TABLE public.usage_snapshots_daily (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  snapshot_date DATE NOT NULL,
  seats_used INTEGER DEFAULT 0,
  sms_sent INTEGER DEFAULT 0,
  whatsapp_sent INTEGER DEFAULT 0,
  storage_gb NUMERIC(10,2) DEFAULT 0,
  api_calls INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(tenant_id, snapshot_date)
);

-- 14. PRICING RULES (dynamic discounts/multipliers)
CREATE TABLE public.pricing_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_type pricing_rule_type NOT NULL,
  name TEXT NOT NULL,
  config JSONB NOT NULL, -- thresholds, percentages, etc.
  effective_date DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 15. UPGRADE REQUESTS (tenant-initiated)
CREATE TABLE public.upgrade_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  requested_by UUID NOT NULL,
  current_plan_id UUID REFERENCES public.plan_instances(id),
  requested_template_id UUID REFERENCES public.plan_templates(id),
  requested_features JSONB,
  reason TEXT,
  status request_status NOT NULL DEFAULT 'pending'::request_status,
  decided_by UUID,
  decided_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 16. PLAN BUILDER CATALOG (UI metadata)
CREATE TABLE public.plan_builder_catalog (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  section_name TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  feature_keys TEXT[],
  parameter_keys TEXT[],
  addon_keys TEXT[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =====================================================
-- RLS POLICIES
-- =====================================================

-- Organizations
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Org admins view own org"
ON public.organizations FOR SELECT
USING (
  id IN (
    SELECT organization_id FROM public.org_users 
    WHERE user_id = auth.uid()
  )
  OR id = (SELECT organization_id FROM public.tenants WHERE id = get_user_tenant(auth.uid()))
);

CREATE POLICY "Vendors manage all orgs"
ON public.organizations FOR ALL
USING (has_role(auth.uid(), 'vendor'::app_role));

-- Org users
ALTER TABLE public.org_users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Org admins view org users"
ON public.org_users FOR SELECT
USING (
  organization_id IN (
    SELECT organization_id FROM public.org_users 
    WHERE user_id = auth.uid()
  )
  OR has_role(auth.uid(), 'vendor'::app_role)
);

-- Plan templates (vendor-only)
ALTER TABLE public.plan_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Vendors manage templates"
ON public.plan_templates FOR ALL
USING (has_role(auth.uid(), 'vendor'::app_role));

CREATE POLICY "Users view active templates"
ON public.plan_templates FOR SELECT
USING (status = 'active'::plan_status);

-- Plan instances
ALTER TABLE public.plan_instances ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Org admins view own plans"
ON public.plan_instances FOR SELECT
USING (
  organization_id IN (
    SELECT organization_id FROM public.org_users 
    WHERE user_id = auth.uid()
  )
  OR tenant_id = get_user_tenant(auth.uid())
  OR has_role(auth.uid(), 'vendor'::app_role)
);

CREATE POLICY "Vendors manage plan instances"
ON public.plan_instances FOR ALL
USING (has_role(auth.uid(), 'vendor'::app_role));

-- Feature catalogs (public read)
ALTER TABLE public.feature_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parameter_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addon_catalog ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Everyone views catalog" ON public.feature_catalog FOR SELECT USING (true);
CREATE POLICY "Everyone views params" ON public.parameter_catalog FOR SELECT USING (true);
CREATE POLICY "Everyone views addons" ON public.addon_catalog FOR SELECT USING (true);

CREATE POLICY "Vendors manage catalog" ON public.feature_catalog FOR ALL USING (has_role(auth.uid(), 'vendor'::app_role));
CREATE POLICY "Vendors manage params" ON public.parameter_catalog FOR ALL USING (has_role(auth.uid(), 'vendor'::app_role));
CREATE POLICY "Vendors manage addons" ON public.addon_catalog FOR ALL USING (has_role(auth.uid(), 'vendor'::app_role));

-- Tenant overrides
ALTER TABLE public.tenant_feature_overrides ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Tenants view own overrides"
ON public.tenant_feature_overrides FOR SELECT
USING (tenant_id = get_user_tenant(auth.uid()));

CREATE POLICY "Vendors manage overrides"
ON public.tenant_feature_overrides FOR ALL
USING (has_role(auth.uid(), 'vendor'::app_role));

-- Subscription invoices (org-level billing)
ALTER TABLE public.subscription_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_line_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Org billing views invoices"
ON public.subscription_invoices FOR SELECT
USING (
  organization_id IN (
    SELECT organization_id FROM public.org_users 
    WHERE user_id = auth.uid() AND role = 'org_billing'::org_role
  )
  OR has_role(auth.uid(), 'vendor'::app_role)
);

CREATE POLICY "Org billing views line items"
ON public.subscription_line_items FOR SELECT
USING (
  invoice_id IN (
    SELECT id FROM public.subscription_invoices
    WHERE organization_id IN (
      SELECT organization_id FROM public.org_users 
      WHERE user_id = auth.uid()
    )
  )
  OR has_role(auth.uid(), 'vendor'::app_role)
);

CREATE POLICY "Vendors manage invoices"
ON public.subscription_invoices FOR ALL
USING (has_role(auth.uid(), 'vendor'::app_role));

CREATE POLICY "Vendors manage line items"
ON public.subscription_line_items FOR ALL
USING (has_role(auth.uid(), 'vendor'::app_role));

-- Usage events & snapshots
ALTER TABLE public.usage_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usage_snapshots_daily ENABLE ROW LEVEL SECURITY;

CREATE POLICY "System logs usage events"
ON public.usage_events FOR INSERT
WITH CHECK (true);

CREATE POLICY "Tenants view own usage"
ON public.usage_events FOR SELECT
USING (tenant_id = get_user_tenant(auth.uid()) OR has_role(auth.uid(), 'vendor'::app_role));

CREATE POLICY "Tenants view own snapshots"
ON public.usage_snapshots_daily FOR SELECT
USING (tenant_id = get_user_tenant(auth.uid()) OR has_role(auth.uid(), 'vendor'::app_role));

CREATE POLICY "System creates snapshots"
ON public.usage_snapshots_daily FOR INSERT
WITH CHECK (true);

CREATE POLICY "System updates snapshots"
ON public.usage_snapshots_daily FOR UPDATE
USING (true);

-- Pricing rules (vendor-only)
ALTER TABLE public.pricing_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Vendors manage pricing"
ON public.pricing_rules FOR ALL
USING (has_role(auth.uid(), 'vendor'::app_role));

CREATE POLICY "Everyone views active pricing"
ON public.pricing_rules FOR SELECT
USING (
  effective_date <= CURRENT_DATE 
  AND (end_date IS NULL OR end_date >= CURRENT_DATE)
);

-- Upgrade requests
ALTER TABLE public.upgrade_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Tenants create requests"
ON public.upgrade_requests FOR INSERT
WITH CHECK (tenant_id = get_user_tenant(auth.uid()));

CREATE POLICY "Tenants view own requests"
ON public.upgrade_requests FOR SELECT
USING (tenant_id = get_user_tenant(auth.uid()) OR has_role(auth.uid(), 'vendor'::app_role));

CREATE POLICY "Tenants cancel pending requests"
ON public.upgrade_requests FOR UPDATE
USING (
  tenant_id = get_user_tenant(auth.uid()) 
  AND status = 'pending'::request_status
  AND requested_by = auth.uid()
)
WITH CHECK (status = 'cancelled'::request_status);

CREATE POLICY "Vendors decide requests"
ON public.upgrade_requests FOR UPDATE
USING (has_role(auth.uid(), 'vendor'::app_role));

-- Plan builder catalog (public read, vendor write)
ALTER TABLE public.plan_builder_catalog ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Everyone views builder catalog"
ON public.plan_builder_catalog FOR SELECT
USING (true);

CREATE POLICY "Vendors manage builder catalog"
ON public.plan_builder_catalog FOR ALL
USING (has_role(auth.uid(), 'vendor'::app_role));

-- =====================================================
-- TRIGGERS
-- =====================================================

CREATE TRIGGER update_organizations_updated_at
  BEFORE UPDATE ON public.organizations
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_plan_templates_updated_at
  BEFORE UPDATE ON public.plan_templates
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_plan_instances_updated_at
  BEFORE UPDATE ON public.plan_instances
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_tenant_overrides_updated_at
  BEFORE UPDATE ON public.tenant_feature_overrides
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_subscription_invoices_updated_at
  BEFORE UPDATE ON public.subscription_invoices
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_upgrade_requests_updated_at
  BEFORE UPDATE ON public.upgrade_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- =====================================================
-- INDEXES FOR PERFORMANCE
-- =====================================================

CREATE INDEX idx_tenants_organization_id ON public.tenants(organization_id);
CREATE INDEX idx_org_users_organization_id ON public.org_users(organization_id);
CREATE INDEX idx_org_users_user_id ON public.org_users(user_id);
CREATE INDEX idx_plan_instances_organization_id ON public.plan_instances(organization_id);
CREATE INDEX idx_plan_instances_tenant_id ON public.plan_instances(tenant_id);
CREATE INDEX idx_plan_instances_status ON public.plan_instances(status);
CREATE INDEX idx_subscription_invoices_org_id ON public.subscription_invoices(organization_id);
CREATE INDEX idx_usage_events_tenant_date ON public.usage_events(tenant_id, created_at DESC);
CREATE INDEX idx_usage_snapshots_tenant_date ON public.usage_snapshots_daily(tenant_id, snapshot_date DESC);
CREATE INDEX idx_upgrade_requests_tenant_status ON public.upgrade_requests(tenant_id, status);

-- =====================================================
-- SEED DEFAULT PLAN TEMPLATES
-- =====================================================

INSERT INTO public.plan_templates (name, version, status, features, parameters, pricing) VALUES
('Free', 1, 'active', 
 '{"core_sis": true, "basic_exams": true, "basic_library": true, "email_comms": true}'::jsonb,
 '{"max_seats": 200, "institution_level": "primary", "storage_gb": 5, "sms_quota": 0}'::jsonb,
 '{"base_monthly": 0, "base_annual": 0}'::jsonb
),
('Bronze', 1, 'active',
 '{"core_sis": true, "exam_pdfs": true, "assignments": true, "library": true, "email_comms": true, "sms_comms": true}'::jsonb,
 '{"max_seats": 500, "storage_gb": 20, "sms_quota": 500}'::jsonb,
 '{"base_monthly": 5000, "base_annual": 51000}'::jsonb
),
('Silver', 1, 'active',
 '{"core_sis": true, "exam_pdfs": true, "fees_billing": true, "receipts": true, "dunning": true, "mobile_money": true, "email_comms": true, "sms_comms": true}'::jsonb,
 '{"max_seats": 2000, "storage_gb": 50, "sms_quota": 2000}'::jsonb,
 '{"base_monthly": 15000, "base_annual": 153000}'::jsonb
),
('Gold', 1, 'active',
 '{"core_sis": true, "exam_pdfs": true, "fees_billing": true, "whatsapp": true, "gov_exports": true, "white_label": true, "advanced_timetable": true, "basic_analytics": true, "multi_school": true, "email_comms": true, "sms_comms": true}'::jsonb,
 '{"max_seats": 10000, "storage_gb": 200, "sms_quota": 5000, "whatsapp_quota": 1000}'::jsonb,
 '{"base_monthly": 50000, "base_annual": 510000}'::jsonb
),
('Platinum', 1, 'active',
 '{"core_sis": true, "exam_pdfs": true, "fees_billing": true, "whatsapp": true, "gov_exports": true, "white_label": true, "advanced_timetable": true, "advanced_analytics": true, "integrations_hub": true, "sso": true, "data_residency": true, "api_access": true, "multi_school": true, "email_comms": true, "sms_comms": true}'::jsonb,
 '{"max_seats": 999999, "storage_gb": 1000, "sms_quota": 20000, "whatsapp_quota": 5000, "api_calls": 100000}'::jsonb,
 '{"base_monthly": 150000, "base_annual": 1530000}'::jsonb
);

-- =====================================================
-- SEED FEATURE CATALOG
-- =====================================================

INSERT INTO public.feature_catalog (key, name, description, feature_type, base_price) VALUES
('core_sis', 'Core Student Information System', 'Student records, enrollment, basic reporting', 'capability', 0),
('basic_exams', 'Basic Exams', 'Create assessments and enter grades (no PDF)', 'capability', 0),
('exam_pdfs', 'Exam PDFs & Report Cards', 'Generate printable exam reports and report cards', 'capability', 2000),
('fees_billing', 'Fees & Billing', 'Invoice generation, payment tracking, receipts', 'capability', 5000),
('mobile_money', 'Mobile Money Integration', 'M-Pesa and other mobile payment gateways', 'capability', 3000),
('whatsapp', 'WhatsApp Messaging', 'Send notifications via WhatsApp', 'capability', 8000),
('gov_exports', 'Government Exports', 'Export data in government-required formats', 'capability', 4000),
('white_label', 'White Label', 'Custom domain and branding', 'capability', 10000),
('advanced_timetable', 'Advanced Timetable', 'Auto-generation and conflict detection', 'capability', 3000),
('basic_analytics', 'Basic Analytics', 'Performance trends and distributions', 'capability', 2000),
('advanced_analytics', 'Advanced Analytics', 'Predictive insights and custom reports', 'capability', 8000),
('integrations_hub', 'Integrations Hub', 'Third-party integrations and webhooks', 'capability', 12000),
('sso', 'Single Sign-On', 'Google/Microsoft SSO', 'capability', 5000),
('data_residency', 'Data Residency', 'Choose data storage region', 'capability', 0),
('api_access', 'API Access', 'REST API for custom integrations', 'capability', 10000),
('multi_school', 'Multi-School Management', 'Manage multiple schools under one org', 'capability', 0),
('email_comms', 'Email Communications', 'Send emails to parents/students', 'capability', 0),
('sms_comms', 'SMS Communications', 'Send SMS notifications', 'capability', 1000),
('assignments', 'Assignments & Homework', 'Teacher assignments and student submissions', 'capability', 1500),
('library', 'Library Management', 'Book tracking and circulation', 'capability', 1500),
('receipts', 'Receipt Generation', 'Automated receipt numbering and PDFs', 'capability', 1000),
('dunning', 'Payment Reminders', 'Automated overdue payment reminders', 'capability', 2000);

-- =====================================================
-- SEED PARAMETER CATALOG
-- =====================================================

INSERT INTO public.parameter_catalog (key, name, description, unit, pricing_tiers) VALUES
('max_seats', 'Student Seats', 'Maximum number of active students', 'seats', 
 '[{"min": 0, "max": 200, "price_per_unit": 0}, {"min": 201, "max": 500, "price_per_unit": 10}, {"min": 501, "max": 2000, "price_per_unit": 8}, {"min": 2001, "max": 10000, "price_per_unit": 6}, {"min": 10001, "max": 999999, "price_per_unit": 4}]'::jsonb
),
('storage_gb', 'Storage', 'File storage capacity', 'GB',
 '[{"min": 0, "max": 10, "price_per_unit": 0}, {"min": 11, "max": 50, "price_per_unit": 50}, {"min": 51, "max": 200, "price_per_unit": 40}, {"min": 201, "max": 1000, "price_per_unit": 30}]'::jsonb
),
('sms_quota', 'SMS Messages', 'Monthly SMS message quota', 'messages',
 '[{"min": 0, "max": 500, "price_per_unit": 1}, {"min": 501, "max": 5000, "price_per_unit": 0.8}, {"min": 5001, "max": 20000, "price_per_unit": 0.6}]'::jsonb
),
('whatsapp_quota', 'WhatsApp Messages', 'Monthly WhatsApp message quota', 'messages',
 '[{"min": 0, "max": 1000, "price_per_unit": 1.5}, {"min": 1001, "max": 5000, "price_per_unit": 1.2}]'::jsonb
),
('api_calls', 'API Calls', 'Monthly API call limit', 'calls',
 '[{"min": 0, "max": 10000, "price_per_unit": 0.1}, {"min": 10001, "max": 100000, "price_per_unit": 0.05}]'::jsonb
);

-- =====================================================
-- SEED ADDON CATALOG
-- =====================================================

INSERT INTO public.addon_catalog (key, name, description, unit, price) VALUES
('extra_sms_1000', 'Extra 1,000 SMS', 'Additional 1,000 SMS messages', 'pack', 800),
('extra_sms_5000', 'Extra 5,000 SMS', 'Additional 5,000 SMS messages', 'pack', 3500),
('extra_storage_50gb', 'Extra 50GB Storage', 'Additional 50GB file storage', 'pack', 1500),
('extra_storage_100gb', 'Extra 100GB Storage', 'Additional 100GB file storage', 'pack', 2500),
('priority_sla', 'Priority SLA', '4-hour response time guarantee', 'service', 20000),
('extra_api_50k', 'Extra 50K API Calls', 'Additional 50,000 API calls per month', 'pack', 2000);

-- =====================================================
-- SEED PRICING RULES
-- =====================================================

INSERT INTO public.pricing_rules (rule_type, name, config, effective_date) VALUES
('multi_school', 'Multi-School Discount Tiers', 
 '{"tiers": [{"min_schools": 2, "max_schools": 4, "discount_pct": 5}, {"min_schools": 5, "max_schools": 9, "discount_pct": 10}, {"min_schools": 10, "max_schools": 999, "discount_pct": 15}], "applies_to": "seat_component"}'::jsonb,
 CURRENT_DATE
),
('annual_prepay', 'Annual Prepayment Discount', 
 '{"discount_pct": 15, "applies_to": "total"}'::jsonb,
 CURRENT_DATE
),
('institution_multiplier', 'Institution Level Multipliers', 
 '{"primary": 1.00, "secondary": 1.05, "tvet": 1.10, "university": 1.20}'::jsonb,
 CURRENT_DATE
);

-- =====================================================
-- SEED PLAN BUILDER CATALOG
-- =====================================================

INSERT INTO public.plan_builder_catalog (section_name, display_order, feature_keys, parameter_keys) VALUES
('Core Features', 1, ARRAY['core_sis', 'basic_exams', 'exam_pdfs', 'assignments', 'library'], ARRAY[]::text[]),
('Finance & Billing', 2, ARRAY['fees_billing', 'receipts', 'mobile_money', 'dunning'], ARRAY[]::text[]),
('Communications', 3, ARRAY['email_comms', 'sms_comms', 'whatsapp'], ARRAY['sms_quota', 'whatsapp_quota']),
('Advanced Features', 4, ARRAY['advanced_timetable', 'basic_analytics', 'advanced_analytics', 'gov_exports'], ARRAY[]::text[]),
('Enterprise', 5, ARRAY['white_label', 'integrations_hub', 'sso', 'data_residency', 'api_access', 'multi_school'], ARRAY['api_calls']),
('Capacity', 6, ARRAY[]::text[], ARRAY['max_seats', 'storage_gb']);

-- =====================================================
-- ADD VENDOR ROLE TO ENUM IF NOT EXISTS
-- =====================================================

DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_enum e ON t.oid = e.enumtypid WHERE t.typname = 'app_role' AND e.enumlabel = 'vendor') THEN
    ALTER TYPE app_role ADD VALUE 'vendor';
  END IF;
END $$;