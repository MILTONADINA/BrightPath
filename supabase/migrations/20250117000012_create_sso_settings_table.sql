-- Create SSO settings table for tenant-specific SSO configuration
CREATE TABLE IF NOT EXISTS public.sso_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  provider_type TEXT NOT NULL CHECK (provider_type IN ('oauth', 'saml')),
  provider TEXT, -- 'google', 'microsoft', 'okta', 'custom', etc.
  client_id TEXT,
  client_secret TEXT,
  redirect_uri TEXT,
  entity_id TEXT, -- SAML Entity ID
  sso_url TEXT, -- SAML SSO URL
  certificate TEXT, -- SAML X.509 certificate
  attribute_mapping JSONB, -- SAML attribute mapping
  is_enabled BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(tenant_id)
);

-- Enable RLS
ALTER TABLE public.sso_settings ENABLE ROW LEVEL SECURITY;

-- RLS Policies for sso_settings
CREATE POLICY "Tenant admins manage SSO settings"
  ON public.sso_settings
  FOR ALL
  USING (
    tenant_id = get_user_tenant(auth.uid())
    AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'owner'::app_role))
  );

CREATE POLICY "Tenant staff view SSO settings"
  ON public.sso_settings
  FOR SELECT
  USING (
    tenant_id = get_user_tenant(auth.uid())
    AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'owner'::app_role) OR has_role(auth.uid(), 'principal'::app_role))
  );

-- Indexes
CREATE INDEX idx_sso_settings_tenant_id ON public.sso_settings(tenant_id);
CREATE INDEX idx_sso_settings_enabled ON public.sso_settings(tenant_id, is_enabled) WHERE is_enabled = true;

-- Trigger
CREATE TRIGGER update_sso_settings_updated_at
  BEFORE UPDATE ON public.sso_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

