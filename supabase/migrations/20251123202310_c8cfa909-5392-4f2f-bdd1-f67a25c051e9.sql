-- Batch 9: Create Missing Foundation Tables

-- Add missing code column to courses
ALTER TABLE public.courses
  ADD COLUMN IF NOT EXISTS code TEXT UNIQUE;

CREATE INDEX IF NOT EXISTS idx_courses_code ON public.courses(code);

-- Create fee_structures table properly
CREATE TABLE IF NOT EXISTS public.fee_structures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  academic_year_id UUID REFERENCES public.academic_years(id),
  program_id UUID REFERENCES public.programs(id),
  amount NUMERIC(12,2) NOT NULL,
  currency TEXT DEFAULT 'KES',
  billing_frequency TEXT DEFAULT 'termly',
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_fee_structures_tenant ON public.fee_structures(tenant_id);
CREATE INDEX idx_fee_structures_school ON public.fee_structures(school_id);

ALTER TABLE public.fee_structures ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Fee structures tenant isolation" ON public.fee_structures
  FOR ALL USING (tenant_id = public.get_user_tenant(auth.uid()));

-- Create fee_profiles table
CREATE TABLE IF NOT EXISTS public.fee_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL,
  amount NUMERIC(12,2) NOT NULL,
  is_mandatory BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_fee_profiles_tenant ON public.fee_profiles(tenant_id);

ALTER TABLE public.fee_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Fee profiles tenant isolation" ON public.fee_profiles
  FOR ALL USING (tenant_id = public.get_user_tenant(auth.uid()));

-- Create invoice_items table
CREATE TABLE IF NOT EXISTS public.invoice_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  fee_profile_id UUID REFERENCES public.fee_profiles(id),
  description TEXT NOT NULL,
  amount NUMERIC(12,2) NOT NULL,
  quantity INTEGER DEFAULT 1,
  total_amount NUMERIC(12,2) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_invoice_items_invoice ON public.invoice_items(invoice_id);

ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Invoice items tenant isolation" ON public.invoice_items
  FOR ALL USING (
    invoice_id IN (
      SELECT id FROM public.invoices WHERE tenant_id = public.get_user_tenant(auth.uid())
    )
  );

-- Create webhook_logs and other critical tables
CREATE TABLE IF NOT EXISTS public.webhook_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  processed BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_webhook_logs_tenant ON public.webhook_logs(tenant_id);
CREATE INDEX idx_webhook_logs_provider ON public.webhook_logs(provider);

ALTER TABLE public.webhook_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Webhook logs tenant isolation" ON public.webhook_logs
  FOR ALL USING (
    tenant_id IS NULL OR 
    tenant_id = public.get_user_tenant(auth.uid())
  );

-- Create entitlement_denials table
CREATE TABLE IF NOT EXISTS public.entitlement_denials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id),
  feature_key TEXT NOT NULL,
  denial_reason TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_entitlement_denials_tenant ON public.entitlement_denials(tenant_id);

ALTER TABLE public.entitlement_denials ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Entitlement denials admin view" ON public.entitlement_denials
  FOR SELECT USING (public.has_role(auth.uid(), 'admin'::app_role));

-- Create rate_limit tables
CREATE TABLE IF NOT EXISTS public.rate_limit_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  endpoint_key TEXT NOT NULL UNIQUE,
  max_requests INTEGER NOT NULL,
  window_seconds INTEGER NOT NULL,
  enabled BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.rate_limit_configs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Rate limit configs admin only" ON public.rate_limit_configs
  FOR ALL USING (public.has_role(auth.uid(), 'platform_admin'::app_role));

CREATE TABLE IF NOT EXISTS public.rate_limit_usage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  endpoint_key TEXT NOT NULL,
  scope_type TEXT NOT NULL,
  scope_id TEXT NOT NULL,
  request_count INTEGER DEFAULT 1,
  window_start TIMESTAMPTZ NOT NULL,
  window_end TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_rate_limit_usage_endpoint ON public.rate_limit_usage(endpoint_key);

ALTER TABLE public.rate_limit_usage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Rate limit usage system only" ON public.rate_limit_usage
  FOR ALL USING (true);