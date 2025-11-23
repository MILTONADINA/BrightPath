-- Batch 20: Create missing lookup and configuration tables

-- Create grading_rubrics table
CREATE TABLE IF NOT EXISTS public.grading_rubrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  rubric_data JSONB NOT NULL,
  max_points DECIMAL(10,2),
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Create certificate_templates table
CREATE TABLE IF NOT EXISTS public.certificate_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  template_type TEXT NOT NULL,
  template_html TEXT NOT NULL,
  variables JSONB DEFAULT '[]'::jsonb,
  orientation TEXT DEFAULT 'landscape',
  page_size TEXT DEFAULT 'A4',
  is_default BOOLEAN DEFAULT false,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Create invoice_templates table
CREATE TABLE IF NOT EXISTS public.invoice_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  template_html TEXT NOT NULL,
  footer_text TEXT,
  terms_and_conditions TEXT,
  logo_url TEXT,
  is_default BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Create receipt_templates table
CREATE TABLE IF NOT EXISTS public.receipt_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  template_html TEXT NOT NULL,
  footer_text TEXT,
  logo_url TEXT,
  include_qr_code BOOLEAN DEFAULT true,
  include_barcode BOOLEAN DEFAULT false,
  is_default BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.grading_rubrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certificate_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.receipt_templates ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Users view rubrics in their tenant" ON public.grading_rubrics
  FOR SELECT USING (tenant_id = get_user_tenant(auth.uid()));

CREATE POLICY "Teachers manage rubrics" ON public.grading_rubrics
  FOR ALL USING (tenant_id = get_user_tenant(auth.uid()) AND (has_role(auth.uid(), 'teacher'::app_role) OR has_role(auth.uid(), 'admin'::app_role)));

CREATE POLICY "Users view certificate templates" ON public.certificate_templates
  FOR SELECT USING (tenant_id = get_user_tenant(auth.uid()));

CREATE POLICY "Admins manage certificate templates" ON public.certificate_templates
  FOR ALL USING (tenant_id = get_user_tenant(auth.uid()) AND has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Finance view invoice templates" ON public.invoice_templates
  FOR SELECT USING (tenant_id = get_user_tenant(auth.uid()));

CREATE POLICY "Admins manage invoice templates" ON public.invoice_templates
  FOR ALL USING (tenant_id = get_user_tenant(auth.uid()) AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'finance'::app_role)));

CREATE POLICY "Finance view receipt templates" ON public.receipt_templates
  FOR SELECT USING (tenant_id = get_user_tenant(auth.uid()));

CREATE POLICY "Admins manage receipt templates" ON public.receipt_templates
  FOR ALL USING (tenant_id = get_user_tenant(auth.uid()) AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'finance'::app_role)));

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_grading_rubrics_tenant ON public.grading_rubrics(tenant_id);
CREATE INDEX IF NOT EXISTS idx_certificate_templates_tenant ON public.certificate_templates(tenant_id);
CREATE INDEX IF NOT EXISTS idx_invoice_templates_tenant ON public.invoice_templates(tenant_id);
CREATE INDEX IF NOT EXISTS idx_receipt_templates_tenant ON public.receipt_templates(tenant_id);

-- Create triggers
CREATE TRIGGER set_grading_rubrics_updated_at BEFORE UPDATE ON public.grading_rubrics
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER set_certificate_templates_updated_at BEFORE UPDATE ON public.certificate_templates
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER set_invoice_templates_updated_at BEFORE UPDATE ON public.invoice_templates
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER set_receipt_templates_updated_at BEFORE UPDATE ON public.receipt_templates
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();