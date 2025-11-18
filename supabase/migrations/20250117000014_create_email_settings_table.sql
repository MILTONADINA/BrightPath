-- Create email settings table for tenant-specific email/SMTP configuration
CREATE TABLE IF NOT EXISTS public.email_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'smtp',
  is_enabled BOOLEAN NOT NULL DEFAULT false,
  smtp_host TEXT,
  smtp_port INTEGER DEFAULT 587,
  smtp_username TEXT,
  smtp_password TEXT,
  from_email TEXT,
  from_name TEXT,
  use_tls BOOLEAN NOT NULL DEFAULT true,
  use_ssl BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(tenant_id)
);

-- Enable RLS
ALTER TABLE public.email_settings ENABLE ROW LEVEL SECURITY;

-- RLS Policies for email_settings
CREATE POLICY "Tenant admins manage email settings"
  ON public.email_settings
  FOR ALL
  USING (
    tenant_id = get_user_tenant(auth.uid())
    AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'owner'::app_role))
  );

CREATE POLICY "Tenant staff view email settings"
  ON public.email_settings
  FOR SELECT
  USING (
    tenant_id = get_user_tenant(auth.uid())
    AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'owner'::app_role) OR has_role(auth.uid(), 'principal'::app_role))
  );

-- Indexes
CREATE INDEX idx_email_settings_tenant_id ON public.email_settings(tenant_id);
CREATE INDEX idx_email_settings_enabled ON public.email_settings(tenant_id, is_enabled) WHERE is_enabled = true;

-- Trigger
CREATE TRIGGER update_email_settings_updated_at
  BEFORE UPDATE ON public.email_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

