-- Create WhatsApp settings table for tenant-specific WhatsApp Business API configuration
CREATE TABLE IF NOT EXISTS public.whatsapp_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'whatsapp_business',
  is_enabled BOOLEAN NOT NULL DEFAULT false,
  is_sandbox BOOLEAN NOT NULL DEFAULT true,
  phone_number_id TEXT,
  business_account_id TEXT,
  access_token TEXT,
  webhook_verify_token TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(tenant_id)
);

-- Enable RLS
ALTER TABLE public.whatsapp_settings ENABLE ROW LEVEL SECURITY;

-- Tenant admins manage WhatsApp settings
CREATE POLICY "Tenant admins manage WhatsApp settings"
ON public.whatsapp_settings
FOR ALL
USING (
  tenant_id = get_user_tenant(auth.uid())
  AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'owner'::app_role))
);

-- Tenant staff view WhatsApp settings
CREATE POLICY "Tenant staff view WhatsApp settings"
ON public.whatsapp_settings
FOR SELECT
USING (tenant_id = get_user_tenant(auth.uid()));

-- Create updated_at trigger
CREATE TRIGGER update_whatsapp_settings_updated_at
  BEFORE UPDATE ON public.whatsapp_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create indexes
CREATE INDEX idx_whatsapp_settings_tenant_id ON public.whatsapp_settings(tenant_id);
CREATE INDEX idx_whatsapp_settings_enabled ON public.whatsapp_settings(tenant_id, is_enabled) WHERE is_enabled = true;