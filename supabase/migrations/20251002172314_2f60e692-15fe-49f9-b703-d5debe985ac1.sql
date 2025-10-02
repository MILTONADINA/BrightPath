-- Add M-Pesa integration settings table
CREATE TABLE IF NOT EXISTS mpesa_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'safaricom', -- safaricom or africas_talking
  is_enabled boolean NOT NULL DEFAULT false,
  is_sandbox boolean NOT NULL DEFAULT true,
  shortcode text,
  consumer_key text,
  consumer_secret text,
  passkey text,
  callback_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(tenant_id)
);

-- Enable RLS
ALTER TABLE mpesa_settings ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Tenant admins manage M-Pesa settings"
  ON mpesa_settings FOR ALL
  USING (
    tenant_id = get_user_tenant(auth.uid()) AND
    (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'owner'::app_role))
  );

CREATE POLICY "Tenant staff view M-Pesa settings"
  ON mpesa_settings FOR SELECT
  USING (tenant_id = get_user_tenant(auth.uid()));

-- Index
CREATE INDEX idx_mpesa_settings_tenant ON mpesa_settings(tenant_id);

-- Trigger for updated_at
CREATE TRIGGER update_mpesa_settings_updated_at
  BEFORE UPDATE ON mpesa_settings
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();