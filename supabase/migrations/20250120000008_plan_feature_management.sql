-- BrightPath / SchoolHub Africa - Plan & Feature Management Migration
-- This migration creates tables for plan catalog, features, entitlements, and tenant overrides
-- Created: 2025-01-20

-- ============================================================================
-- PLAN CATALOG & FEATURES
-- ============================================================================

-- Plan catalog table (referenced in code)
CREATE TABLE IF NOT EXISTS plan_catalog (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    description TEXT,
    tier TEXT NOT NULL, -- 'free', 'basic', 'pro', 'enterprise'
    price_monthly NUMERIC(10,2),
    price_annual NUMERIC(10,2),
    currency TEXT DEFAULT 'KES',
    max_students INTEGER,
    max_staff INTEGER,
    max_storage_gb INTEGER,
    features JSONB DEFAULT '{}',
    is_active BOOLEAN DEFAULT true,
    display_order INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Plan features table (referenced in code)
CREATE TABLE IF NOT EXISTS plan_features (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_catalog_id UUID REFERENCES plan_catalog(id) ON DELETE CASCADE,
    feature_key TEXT NOT NULL,
    feature_name TEXT NOT NULL,
    enabled BOOLEAN DEFAULT true,
    limit_value INTEGER, -- For quota-based features
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(plan_catalog_id, feature_key)
);

-- Feature catalog table
CREATE TABLE IF NOT EXISTS feature_catalog (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    key TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    description TEXT,
    category TEXT, -- 'academic', 'finance', 'communication', 'analytics', etc.
    is_quota_based BOOLEAN DEFAULT false,
    default_limit INTEGER,
    unit TEXT, -- 'count', 'gb', 'minutes', etc.
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Feature levels table (referenced in code)
CREATE TABLE IF NOT EXISTS feature_levels (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    feature_key TEXT NOT NULL,
    level_name TEXT NOT NULL,
    level_value INTEGER NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(feature_key, level_name)
);

-- Feature flags table
CREATE TABLE IF NOT EXISTS feature_flags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    key TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    description TEXT,
    enabled BOOLEAN DEFAULT false,
    rollout_percentage INTEGER DEFAULT 0, -- 0-100
    target_tenants UUID[],
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Feature overrides table
CREATE TABLE IF NOT EXISTS feature_overrides (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    feature_key TEXT NOT NULL,
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    enabled BOOLEAN NOT NULL,
    limit_value INTEGER,
    expires_at TIMESTAMPTZ,
    reason TEXT,
    created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(feature_key, tenant_id)
);

-- ============================================================================
-- TENANT PLAN & CONFIGURATION
-- ============================================================================

-- Tenant plans table
CREATE TABLE IF NOT EXISTS tenant_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    plan_catalog_id UUID REFERENCES plan_catalog(id) ON DELETE SET NULL,
    plan_instance_id UUID, -- Will add FK constraint after plan_instances table is created
    status TEXT DEFAULT 'active', -- 'active', 'cancelled', 'expired', 'suspended'
    started_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ,
    cancelled_at TIMESTAMPTZ,
    cancellation_reason TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tenant_id)
);

-- Add foreign key constraint for plan_instance_id if plan_instances table exists
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'plan_instances') THEN
        ALTER TABLE tenant_plans
        ADD CONSTRAINT tenant_plans_plan_instance_id_fkey
        FOREIGN KEY (plan_instance_id) REFERENCES plan_instances(id) ON DELETE SET NULL;
    END IF;
END $$;

-- Tenant config table (referenced in code)
CREATE TABLE IF NOT EXISTS tenant_config (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    config_key TEXT NOT NULL,
    config_value JSONB NOT NULL,
    description TEXT,
    is_encrypted BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tenant_id, config_key)
);

-- Tenant feature flags table (referenced in code)
CREATE TABLE IF NOT EXISTS tenant_feature_flags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    feature_key TEXT NOT NULL,
    enabled BOOLEAN NOT NULL,
    limit_value INTEGER,
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tenant_id, feature_key)
);

-- Tenant feature overrides table
CREATE TABLE IF NOT EXISTS tenant_feature_overrides (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    feature_key TEXT NOT NULL,
    override_type TEXT NOT NULL, -- 'enable', 'disable', 'limit'
    override_value JSONB,
    reason TEXT,
    expires_at TIMESTAMPTZ,
    created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tenant addons table
CREATE TABLE IF NOT EXISTS tenant_addons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    addon_key TEXT NOT NULL,
    addon_name TEXT NOT NULL,
    price_monthly NUMERIC(10,2),
    price_annual NUMERIC(10,2),
    status TEXT DEFAULT 'active',
    started_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- PLAN BUILDER & DEFINITIONS
-- ============================================================================

-- Plan builder catalog table
CREATE TABLE IF NOT EXISTS plan_builder_catalog (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    description TEXT,
    base_plan_id UUID REFERENCES plan_catalog(id) ON DELETE SET NULL,
    is_custom BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Plan definitions table
CREATE TABLE IF NOT EXISTS plan_definitions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_builder_id UUID REFERENCES plan_builder_catalog(id) ON DELETE CASCADE,
    feature_key TEXT NOT NULL,
    enabled BOOLEAN DEFAULT true,
    limit_value INTEGER,
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(plan_builder_id, feature_key)
);

-- Plan entitlements table
CREATE TABLE IF NOT EXISTS plan_entitlements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_instance_id UUID, -- Will add FK constraint after plan_instances table is created
    feature_key TEXT NOT NULL,
    enabled BOOLEAN DEFAULT true,
    limit_value INTEGER,
    usage_count INTEGER DEFAULT 0,
    reset_period TEXT, -- 'monthly', 'yearly', 'never'
    last_reset_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(plan_instance_id, feature_key)
);

-- Contract overrides table
CREATE TABLE IF NOT EXISTS contract_overrides (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    plan_instance_id UUID, -- Will add FK constraint after plan_instances table is created
    override_type TEXT NOT NULL, -- 'price', 'features', 'limits'
    override_value JSONB NOT NULL,
    effective_date DATE NOT NULL,
    end_date DATE,
    reason TEXT,
    created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- USAGE TRACKING
-- ============================================================================

-- Usage events table
CREATE TABLE IF NOT EXISTS usage_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    feature_key TEXT NOT NULL,
    event_type TEXT NOT NULL, -- 'increment', 'decrement', 'reset'
    amount INTEGER DEFAULT 1,
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Usage counters table
CREATE TABLE IF NOT EXISTS usage_counters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    feature_key TEXT NOT NULL,
    current_count INTEGER DEFAULT 0,
    limit_value INTEGER,
    reset_period TEXT,
    last_reset_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tenant_id, feature_key)
);

-- Usage snapshots (daily) table
CREATE TABLE IF NOT EXISTS usage_snapshots_daily (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    feature_key TEXT NOT NULL,
    snapshot_date DATE NOT NULL,
    usage_count INTEGER DEFAULT 0,
    limit_value INTEGER,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tenant_id, feature_key, snapshot_date)
);

-- ============================================================================
-- UPGRADE REQUESTS
-- ============================================================================

-- Upgrade requests table
CREATE TABLE IF NOT EXISTS upgrade_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    requested_plan_id UUID REFERENCES plan_catalog(id) ON DELETE SET NULL,
    current_plan_id UUID REFERENCES plan_catalog(id) ON DELETE SET NULL,
    requested_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    status TEXT DEFAULT 'pending', -- 'pending', 'approved', 'rejected', 'cancelled'
    reviewed_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- INDEXES
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_plan_features_plan_id ON plan_features(plan_catalog_id);
CREATE INDEX IF NOT EXISTS idx_tenant_plans_tenant_id ON tenant_plans(tenant_id);
CREATE INDEX IF NOT EXISTS idx_tenant_plans_status ON tenant_plans(status);
CREATE INDEX IF NOT EXISTS idx_tenant_config_tenant_id ON tenant_config(tenant_id);
CREATE INDEX IF NOT EXISTS idx_tenant_feature_flags_tenant_id ON tenant_feature_flags(tenant_id);
CREATE INDEX IF NOT EXISTS idx_tenant_feature_flags_feature_key ON tenant_feature_flags(feature_key);
CREATE INDEX IF NOT EXISTS idx_plan_entitlements_plan_instance_id ON plan_entitlements(plan_instance_id);
CREATE INDEX IF NOT EXISTS idx_usage_events_tenant_id ON usage_events(tenant_id);
CREATE INDEX IF NOT EXISTS idx_usage_events_created_at ON usage_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_usage_counters_tenant_id ON usage_counters(tenant_id);
CREATE INDEX IF NOT EXISTS idx_usage_snapshots_tenant_id ON usage_snapshots_daily(tenant_id);
CREATE INDEX IF NOT EXISTS idx_usage_snapshots_date ON usage_snapshots_daily(snapshot_date DESC);

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

ALTER TABLE plan_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE plan_features ENABLE ROW LEVEL SECURITY;
ALTER TABLE feature_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE feature_levels ENABLE ROW LEVEL SECURITY;
ALTER TABLE feature_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE feature_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_feature_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_feature_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_addons ENABLE ROW LEVEL SECURITY;
ALTER TABLE plan_entitlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE usage_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE usage_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE usage_snapshots_daily ENABLE ROW LEVEL SECURITY;

-- Basic tenant isolation policies
CREATE POLICY "Users can view plan catalog" ON plan_catalog
    FOR SELECT USING (true); -- Public catalog

CREATE POLICY "Users can view tenant plans in tenant" ON tenant_plans
    FOR SELECT USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can view tenant config in tenant" ON tenant_config
    FOR SELECT USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can view tenant feature flags in tenant" ON tenant_feature_flags
    FOR SELECT USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

-- ============================================================================
-- TRIGGERS
-- ============================================================================

CREATE TRIGGER update_plan_catalog_updated_at BEFORE UPDATE ON plan_catalog
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_tenant_plans_updated_at BEFORE UPDATE ON tenant_plans
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_tenant_config_updated_at BEFORE UPDATE ON tenant_config
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_tenant_feature_flags_updated_at BEFORE UPDATE ON tenant_feature_flags
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DO $$ BEGIN
    RAISE NOTICE '✓ Plan & Feature Management migration applied successfully';
END $$;

