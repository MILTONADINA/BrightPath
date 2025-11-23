-- Create missing tables that code expects

BEGIN;

-- Create report_templates table
CREATE TABLE IF NOT EXISTS public.report_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  template_type TEXT NOT NULL,
  template_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  variables JSONB DEFAULT '[]'::jsonb,
  is_active BOOLEAN DEFAULT TRUE,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_report_templates_tenant ON public.report_templates(tenant_id);
ALTER TABLE public.report_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view templates in tenant" ON public.report_templates FOR SELECT USING (tenant_id = get_user_tenant(auth.uid()));
CREATE POLICY "Admins manage templates" ON public.report_templates FOR ALL USING (tenant_id = get_user_tenant(auth.uid()) AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'principal'::app_role)));

-- Create system_metrics table
CREATE TABLE IF NOT EXISTS public.system_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
  metric_type TEXT NOT NULL,
  value NUMERIC NOT NULL,
  unit TEXT NOT NULL DEFAULT 'count',
  metadata JSONB DEFAULT '{}'::jsonb,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_system_metrics_tenant ON public.system_metrics(tenant_id);
CREATE INDEX idx_system_metrics_type_time ON public.system_metrics(metric_type, recorded_at DESC);
ALTER TABLE public.system_metrics ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins view metrics" ON public.system_metrics FOR SELECT USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'owner'::app_role));
CREATE POLICY "System insert metrics" ON public.system_metrics FOR INSERT WITH CHECK (true);

-- Create subscription_assignments table
CREATE TABLE IF NOT EXISTS public.subscription_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  institution_id UUID NOT NULL,
  assigned_by UUID REFERENCES public.profiles(id),
  assigned_at TIMESTAMPTZ DEFAULT NOW(),
  status TEXT DEFAULT 'active',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_subscription_assignments_tenant ON public.subscription_assignments(tenant_id);
CREATE INDEX idx_subscription_assignments_org ON public.subscription_assignments(organization_id);
ALTER TABLE public.subscription_assignments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Org admins manage assignments" ON public.subscription_assignments FOR ALL USING (organization_id IN (SELECT organization_id FROM public.org_users WHERE user_id = auth.uid()));

COMMIT;