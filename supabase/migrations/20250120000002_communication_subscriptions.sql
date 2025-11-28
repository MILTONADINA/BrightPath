-- BrightPath / SchoolHub Africa - Communication & Subscriptions Migration
-- This migration creates tables for communications, subscriptions, and billing
-- Created: 2025-01-20

-- ============================================================================
-- COMMUNICATION
-- ============================================================================

-- Communications table
CREATE TABLE IF NOT EXISTS communications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    sender_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
    channel TEXT NOT NULL, -- 'sms', 'email', 'whatsapp', 'in-app'
    type TEXT,
    subject TEXT,
    body TEXT NOT NULL,
    status TEXT DEFAULT 'draft', -- 'draft', 'pending', 'sent', 'failed', 'cancelled'
    priority TEXT,
    template_id UUID,
    parent_communication_id UUID REFERENCES communications(id) ON DELETE SET NULL,
    scheduled_at TIMESTAMPTZ,
    scheduled_for TIMESTAMPTZ,
    scheduled_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    send_immediately BOOLEAN DEFAULT true,
    sent_at TIMESTAMPTZ,
    delivery_count INTEGER DEFAULT 0,
    read_count INTEGER DEFAULT 0,
    failed_count INTEGER DEFAULT 0,
    retry_count INTEGER DEFAULT 0,
    last_retry_at TIMESTAMPTZ,
    recurring BOOLEAN DEFAULT false,
    recurrence_pattern TEXT,
    cancelled BOOLEAN DEFAULT false,
    cancelled_at TIMESTAMPTZ,
    cancelled_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    cancellation_reason TEXT,
    approval_status TEXT,
    approval_requested_at TIMESTAMPTZ,
    approved_at TIMESTAMPTZ,
    approved_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    rejection_reason TEXT,
    attachment_urls TEXT[],
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Communication recipients table
CREATE TABLE IF NOT EXISTS communication_recipients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    communication_id UUID NOT NULL REFERENCES communications(id) ON DELETE CASCADE,
    recipient_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    status TEXT DEFAULT 'pending', -- 'pending', 'sent', 'delivered', 'read', 'failed'
    delivered_at TIMESTAMPTZ,
    read_at TIMESTAMPTZ,
    error_message TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Communication templates table
CREATE TABLE IF NOT EXISTS communication_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    subject TEXT,
    content TEXT NOT NULL,
    variables JSONB,
    is_active BOOLEAN DEFAULT true,
    created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Communication settings table
CREATE TABLE IF NOT EXISTS communication_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    enable_sms BOOLEAN DEFAULT false,
    enable_email BOOLEAN DEFAULT true,
    enable_whatsapp BOOLEAN DEFAULT false,
    sms_enabled BOOLEAN DEFAULT false,
    email_enabled BOOLEAN DEFAULT true,
    push_enabled BOOLEAN DEFAULT false,
    allow_teacher_to_parents BOOLEAN DEFAULT true,
    allow_class_teacher_to_parents BOOLEAN DEFAULT true,
    allow_parents_to_teachers BOOLEAN DEFAULT true,
    allow_parents_to_class_teacher BOOLEAN DEFAULT true,
    allow_parent_to_parent BOOLEAN DEFAULT false,
    allow_student_messaging BOOLEAN DEFAULT false,
    allow_cross_department_communication BOOLEAN DEFAULT false,
    principal_can_broadcast BOOLEAN DEFAULT true,
    hod_can_broadcast_department BOOLEAN DEFAULT true,
    require_principal_approval BOOLEAN DEFAULT false,
    require_approval_for_mass_messages BOOLEAN DEFAULT false,
    approval_threshold INTEGER,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tenant_id)
);

-- Communication permissions table
CREATE TABLE IF NOT EXISTS communication_permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    sender_role TEXT NOT NULL,
    recipient_role TEXT,
    can_send_direct BOOLEAN DEFAULT true,
    can_send_bulk BOOLEAN DEFAULT false,
    requires_approval BOOLEAN DEFAULT false,
    scope_restriction TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Communication quota usage table
CREATE TABLE IF NOT EXISTS communication_quota_usage (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    channel TEXT NOT NULL,
    period_start TIMESTAMPTZ NOT NULL,
    period_end TIMESTAMPTZ NOT NULL,
    period_type TEXT DEFAULT 'monthly',
    quota_limit INTEGER,
    usage_count INTEGER DEFAULT 0,
    overage_count INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Broadcast logs table
CREATE TABLE IF NOT EXISTS broadcast_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID,
    message_id UUID NOT NULL REFERENCES communications(id) ON DELETE CASCADE,
    template_id UUID REFERENCES communication_templates(id) ON DELETE SET NULL,
    broadcast_type TEXT,
    recipient_count INTEGER NOT NULL,
    message_preview TEXT,
    status TEXT NOT NULL,
    sent_at TIMESTAMPTZ,
    rejection_reason TEXT,
    created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- SUBSCRIPTIONS & BILLING
-- ============================================================================

-- Plan templates table
CREATE TABLE IF NOT EXISTS plan_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    features JSONB DEFAULT '{}',
    parameters JSONB DEFAULT '{}',
    pricing JSONB DEFAULT '{}',
    version INTEGER DEFAULT 1,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Plan catalog table
CREATE TABLE IF NOT EXISTS plan_catalog (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    key TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    tier plan_tier NOT NULL,
    monthly_price NUMERIC(10,2) NOT NULL,
    annual_price NUMERIC(10,2) NOT NULL,
    features JSONB DEFAULT '{}',
    parameters JSONB DEFAULT '{}',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Plan instances table
CREATE TABLE IF NOT EXISTS plan_instances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL,
    template_id UUID REFERENCES plan_templates(id) ON DELETE SET NULL,
    template_snapshot JSONB NOT NULL,
    monthly_price NUMERIC(10,2) NOT NULL,
    annual_price NUMERIC(10,2),
    effective_date DATE NOT NULL,
    end_date DATE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tenant subscriptions table
CREATE TABLE IF NOT EXISTS tenant_subscription (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    plan_id UUID NOT NULL REFERENCES plan_catalog(id) ON DELETE RESTRICT,
    status subscription_status DEFAULT 'trial',
    cadence TEXT DEFAULT 'monthly', -- 'monthly', 'annual'
    monthly_price NUMERIC(10,2),
    start_date DATE NOT NULL,
    end_date DATE,
    trial_end_date DATE,
    cancelled_at TIMESTAMPTZ,
    cancellation_reason TEXT,
    template_snapshot JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tenant_id)
);

-- Usage snapshots table
CREATE TABLE IF NOT EXISTS usage_snapshots_daily (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    snapshot_date DATE NOT NULL,
    seats_used INTEGER DEFAULT 0,
    sms_sent INTEGER DEFAULT 0,
    whatsapp_sent INTEGER DEFAULT 0,
    storage_gb NUMERIC(10,2) DEFAULT 0,
    api_calls INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tenant_id, snapshot_date)
);

-- Billing history table
CREATE TABLE IF NOT EXISTS billing_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID,
    entity_type TEXT NOT NULL,
    entity_id UUID,
    event_type TEXT NOT NULL,
    description TEXT NOT NULL,
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Contract overrides table
CREATE TABLE IF NOT EXISTS contract_overrides (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    feature_key TEXT NOT NULL,
    override_value JSONB NOT NULL,
    reason TEXT,
    expires_at TIMESTAMPTZ,
    created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- INDEXES
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_communications_tenant_id ON communications(tenant_id);
CREATE INDEX IF NOT EXISTS idx_communications_sender_id ON communications(sender_id);
CREATE INDEX IF NOT EXISTS idx_communications_status ON communications(status);
CREATE INDEX IF NOT EXISTS idx_communications_scheduled_at ON communications(scheduled_at);
CREATE INDEX IF NOT EXISTS idx_communication_recipients_communication_id ON communication_recipients(communication_id);
CREATE INDEX IF NOT EXISTS idx_communication_recipients_recipient_id ON communication_recipients(recipient_id);
CREATE INDEX IF NOT EXISTS idx_communication_templates_tenant_id ON communication_templates(tenant_id);
CREATE INDEX IF NOT EXISTS idx_tenant_subscription_tenant_id ON tenant_subscription(tenant_id);
CREATE INDEX IF NOT EXISTS idx_tenant_subscription_status ON tenant_subscription(status);
CREATE INDEX IF NOT EXISTS idx_usage_snapshots_tenant_date ON usage_snapshots_daily(tenant_id, snapshot_date);

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

ALTER TABLE communications ENABLE ROW LEVEL SECURITY;
ALTER TABLE communication_recipients ENABLE ROW LEVEL SECURITY;
ALTER TABLE communication_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE communication_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE communication_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE communication_quota_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE broadcast_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE plan_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE plan_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE plan_instances ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_subscription ENABLE ROW LEVEL SECURITY;
ALTER TABLE usage_snapshots_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE billing_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE contract_overrides ENABLE ROW LEVEL SECURITY;

-- Basic tenant isolation policies
CREATE POLICY "Users can view communications in tenant" ON communications
    FOR SELECT USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can view communication templates in tenant" ON communication_templates
    FOR SELECT USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can view subscription in tenant" ON tenant_subscription
    FOR SELECT USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

-- Plan catalog is readable by all authenticated users
CREATE POLICY "Authenticated users can view plan catalog" ON plan_catalog
    FOR SELECT USING (auth.role() = 'authenticated' AND is_active = true);

-- ============================================================================
-- TRIGGERS
-- ============================================================================

CREATE TRIGGER update_communications_updated_at BEFORE UPDATE ON communications
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_communication_templates_updated_at BEFORE UPDATE ON communication_templates
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_plan_templates_updated_at BEFORE UPDATE ON plan_templates
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_plan_instances_updated_at BEFORE UPDATE ON plan_instances
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_tenant_subscription_updated_at BEFORE UPDATE ON tenant_subscription
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DO $$ BEGIN
    RAISE NOTICE '✓ Communication & Subscriptions migration applied successfully';
END $$;

