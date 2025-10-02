-- Create SMS settings table for tenant-specific SMS provider configuration
CREATE TABLE IF NOT EXISTS public.sms_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'africas_talking',
  is_enabled BOOLEAN NOT NULL DEFAULT false,
  is_sandbox BOOLEAN NOT NULL DEFAULT true,
  api_key TEXT,
  username TEXT,
  sender_id TEXT,
  callback_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(tenant_id)
);

-- Enable RLS
ALTER TABLE public.sms_settings ENABLE ROW LEVEL SECURITY;

-- Tenant admins manage SMS settings
CREATE POLICY "Tenant admins manage SMS settings"
ON public.sms_settings
FOR ALL
USING (
  tenant_id = get_user_tenant(auth.uid())
  AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'owner'::app_role))
);

-- Tenant staff view SMS settings
CREATE POLICY "Tenant staff view SMS settings"
ON public.sms_settings
FOR SELECT
USING (tenant_id = get_user_tenant(auth.uid()));

-- Create updated_at trigger
CREATE TRIGGER update_sms_settings_updated_at
  BEFORE UPDATE ON public.sms_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create index for faster lookups
CREATE INDEX idx_sms_settings_tenant_id ON public.sms_settings(tenant_id);
CREATE INDEX idx_sms_settings_enabled ON public.sms_settings(tenant_id, is_enabled) WHERE is_enabled = true;