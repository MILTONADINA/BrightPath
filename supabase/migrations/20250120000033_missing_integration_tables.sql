-- BrightPath / SchoolHub Africa - Missing Integration Tables
-- Creates tables for Airtel Money and MTN Mobile Money settings
-- Created: 2025-01-20

-- ============================================================================
-- AIRTEL MONEY SETTINGS
-- ============================================================================

CREATE TABLE IF NOT EXISTS airtel_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    api_key TEXT,
    api_secret TEXT,
    merchant_id TEXT,
    environment TEXT DEFAULT 'sandbox', -- 'sandbox' or 'production'
    callback_url TEXT,
    is_enabled BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tenant_id)
);

-- ============================================================================
-- MTN MOBILE MONEY SETTINGS
-- ============================================================================

CREATE TABLE IF NOT EXISTS mtn_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    api_key TEXT,
    api_secret TEXT,
    subscription_key TEXT,
    environment TEXT DEFAULT 'sandbox', -- 'sandbox' or 'production'
    callback_url TEXT,
    is_enabled BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tenant_id)
);

-- ============================================================================
-- INDEXES
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_airtel_settings_tenant_id ON airtel_settings(tenant_id);
CREATE INDEX IF NOT EXISTS idx_mtn_settings_tenant_id ON mtn_settings(tenant_id);

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

ALTER TABLE airtel_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE mtn_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view airtel settings in tenant" ON airtel_settings
    FOR SELECT USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can manage airtel settings in tenant" ON airtel_settings
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can view mtn settings in tenant" ON mtn_settings
    FOR SELECT USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can manage mtn settings in tenant" ON mtn_settings
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

-- ============================================================================
-- TRIGGERS
-- ============================================================================

CREATE TRIGGER update_airtel_settings_updated_at BEFORE UPDATE ON airtel_settings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_mtn_settings_updated_at BEFORE UPDATE ON mtn_settings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DO $$ BEGIN
    RAISE NOTICE '✓ Missing integration tables migration applied successfully';
END $$;

