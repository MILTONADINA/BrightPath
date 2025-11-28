-- BrightPath / SchoolHub Africa - All Optional Tables Migration
-- Creates all 19 optional tables referenced in the codebase
-- Created: 2025-01-20

-- ============================================================================
-- TRANSLATIONS & LOCALIZATION
-- ============================================================================

-- Translations table
CREATE TABLE IF NOT EXISTS translations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    translation_key TEXT NOT NULL,
    locale_code TEXT NOT NULL,
    translation_value TEXT NOT NULL,
    context TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tenant_id, translation_key, locale_code)
);

-- Supported locales table
CREATE TABLE IF NOT EXISTS supported_locales (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    locale_code TEXT NOT NULL,
    locale_name TEXT NOT NULL,
    is_default BOOLEAN DEFAULT false,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tenant_id, locale_code)
);

-- User locale preferences table
CREATE TABLE IF NOT EXISTS user_locale_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    locale_code TEXT NOT NULL DEFAULT 'en',
    date_format TEXT DEFAULT 'DD/MM/YYYY',
    time_format TEXT DEFAULT '24h',
    timezone TEXT DEFAULT 'UTC',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, tenant_id)
);

-- ============================================================================
-- COUNTRY & REGIONAL SETTINGS
-- ============================================================================

-- Country presets table (may already exist, using IF NOT EXISTS)
CREATE TABLE IF NOT EXISTS country_presets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    currency JSONB NOT NULL,
    education JSONB DEFAULT '{}'::JSONB,
    formats JSONB DEFAULT '{}'::JSONB,
    messaging JSONB DEFAULT '{}'::JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Country calendar settings table
CREATE TABLE IF NOT EXISTS country_calendar_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    country_code TEXT NOT NULL,
    weekend_days INTEGER[] DEFAULT ARRAY[0, 6], -- Sunday, Saturday
    work_week_start INTEGER DEFAULT 1, -- Monday
    academic_year_start_month INTEGER DEFAULT 1, -- January
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tenant_id, country_code)
);

-- ============================================================================
-- USER PREFERENCES
-- ============================================================================

-- User accessibility preferences table
-- Note: accessibility_preferences exists but code uses user_accessibility_preferences
-- Create view or ensure table exists with tenant_id
CREATE TABLE IF NOT EXISTS user_accessibility_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    large_text BOOLEAN DEFAULT false,
    high_contrast BOOLEAN DEFAULT false,
    focus_indicators BOOLEAN DEFAULT true,
    keyboard_navigation BOOLEAN DEFAULT true,
    screen_reader_optimized BOOLEAN DEFAULT false,
    reduce_motion BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, tenant_id)
);

-- Create view mapping accessibility_preferences to user_accessibility_preferences if needed
CREATE OR REPLACE VIEW user_accessibility_preferences_view AS
SELECT
    ap.id,
    ap.user_id,
    COALESCE(p.tenant_id, '00000000-0000-0000-0000-000000000000'::UUID) as tenant_id,
    ap.large_text,
    ap.high_contrast,
    ap.focus_indicators,
    ap.keyboard_navigation,
    ap.screen_reader_mode as screen_reader_optimized,
    ap.reduce_motion,
    ap.created_at,
    ap.updated_at
FROM accessibility_preferences ap
LEFT JOIN profiles p ON ap.user_id = p.id;

-- ============================================================================
-- SYSTEM MONITORING
-- ============================================================================

-- System health metrics table
CREATE TABLE IF NOT EXISTS system_health_metrics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    metric_type TEXT NOT NULL,
    value NUMERIC(10,2) NOT NULL,
    unit TEXT,
    metadata JSONB DEFAULT '{}'::JSONB,
    recorded_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- REMINDERS & SCHEDULING
-- ============================================================================

-- Reminder schedule table
CREATE TABLE IF NOT EXISTS reminder_schedule (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    invoice_id UUID REFERENCES invoices(id) ON DELETE CASCADE,
    scheduled_date TIMESTAMPTZ NOT NULL,
    reminder_type TEXT NOT NULL, -- 'before_due', 'after_due', 'overdue'
    days_offset INTEGER DEFAULT 0,
    method TEXT NOT NULL, -- 'email', 'sms', 'both'
    status TEXT DEFAULT 'pending', -- 'pending', 'sent', 'cancelled', 'failed'
    sent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- DEPARTMENT & ROLE MANAGEMENT
-- ============================================================================

-- Department presets table
CREATE TABLE IF NOT EXISTS department_presets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_level TEXT NOT NULL,
    name TEXT NOT NULL,
    code TEXT NOT NULL,
    type TEXT NOT NULL, -- 'academic', 'administrative'
    tags TEXT[] DEFAULT ARRAY[]::TEXT[],
    description TEXT,
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(institution_level, code)
);

-- Role hierarchy table
CREATE TABLE IF NOT EXISTS role_hierarchy (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    role TEXT NOT NULL UNIQUE,
    role_level INTEGER NOT NULL,
    display_name TEXT NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- SECURITY
-- ============================================================================

-- User security settings table
CREATE TABLE IF NOT EXISTS user_security_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    totp_enabled BOOLEAN DEFAULT false,
    backup_codes TEXT[],
    otp_channels TEXT[] DEFAULT ARRAY[]::TEXT[],
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, tenant_id)
);

-- Security events table
CREATE TABLE IF NOT EXISTS security_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
    event_type TEXT NOT NULL,
    severity TEXT NOT NULL CHECK (severity IN ('info', 'warning', 'critical')),
    description TEXT NOT NULL,
    ip_address TEXT,
    metadata JSONB DEFAULT '{}'::JSONB,
    resolved BOOLEAN DEFAULT false,
    resolved_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- RESOURCE SHARING
-- ============================================================================

-- Shared resources table
CREATE TABLE IF NOT EXISTS shared_resources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    owner_tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
    resource_type TEXT NOT NULL, -- 'course_material', 'assessment', 'lesson_plan', 'policy', 'template'
    title TEXT NOT NULL,
    description TEXT,
    content JSONB,
    file_url TEXT,
    file_size INTEGER,
    mime_type TEXT,
    tags TEXT[] DEFAULT ARRAY[]::TEXT[],
    version INTEGER DEFAULT 1,
    is_published BOOLEAN DEFAULT false,
    published_at TIMESTAMPTZ,
    download_count INTEGER DEFAULT 0,
    rating_avg NUMERIC(3,2) DEFAULT 0,
    created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Ensure tenant_id is set from owner_tenant_id if not provided
CREATE OR REPLACE FUNCTION set_shared_resource_tenant_id()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.tenant_id IS NULL THEN
        NEW.tenant_id := NEW.owner_tenant_id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_shared_resource_tenant_id_trigger
    BEFORE INSERT ON shared_resources
    FOR EACH ROW
    EXECUTE FUNCTION set_shared_resource_tenant_id();

-- Resource permissions table
CREATE TABLE IF NOT EXISTS resource_permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    resource_id UUID NOT NULL REFERENCES shared_resources(id) ON DELETE CASCADE,
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
    access_level TEXT NOT NULL, -- 'view', 'download', 'edit', 'admin'
    granted_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    granted_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Resource usage log table
CREATE TABLE IF NOT EXISTS resource_usage_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    resource_id UUID NOT NULL REFERENCES shared_resources(id) ON DELETE CASCADE,
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    action TEXT NOT NULL, -- 'view', 'download', 'edit'
    metadata JSONB DEFAULT '{}'::JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- OFFLINE & PWA
-- ============================================================================

-- Offline pack downloads table
CREATE TABLE IF NOT EXISTS offline_pack_downloads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pack_id UUID NOT NULL REFERENCES offline_packs(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    device_info JSONB,
    downloaded_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- PWA installations table
CREATE TABLE IF NOT EXISTS pwa_installations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    device_info JSONB,
    install_source TEXT, -- 'browser', 'store'
    installed_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, tenant_id)
);

-- ============================================================================
-- PAYMENT & PRICING
-- ============================================================================

-- Payment plans table
CREATE TABLE IF NOT EXISTS payment_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    invoice_id UUID REFERENCES invoices(id) ON DELETE SET NULL,
    total_amount NUMERIC(10,2) NOT NULL,
    installment_amount NUMERIC(10,2) NOT NULL,
    frequency TEXT NOT NULL, -- 'weekly', 'biweekly', 'monthly'
    start_date DATE NOT NULL,
    num_installments INTEGER NOT NULL,
    installments_paid INTEGER DEFAULT 0,
    status TEXT DEFAULT 'active', -- 'active', 'completed', 'defaulted', 'cancelled'
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Pricing tiers table
CREATE TABLE IF NOT EXISTS pricing_tiers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    price_monthly NUMERIC(10,2) NOT NULL,
    price_annual NUMERIC(10,2),
    currency TEXT DEFAULT 'KES',
    max_students INTEGER,
    features TEXT[] DEFAULT ARRAY[]::TEXT[],
    is_active BOOLEAN DEFAULT true,
    display_order INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- INDEXES
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_translations_tenant_locale ON translations(tenant_id, locale_code);
CREATE INDEX IF NOT EXISTS idx_translations_key ON translations(translation_key);
CREATE INDEX IF NOT EXISTS idx_supported_locales_tenant ON supported_locales(tenant_id);
CREATE INDEX IF NOT EXISTS idx_user_locale_preferences_user ON user_locale_preferences(user_id, tenant_id);
CREATE INDEX IF NOT EXISTS idx_country_calendar_settings_tenant ON country_calendar_settings(tenant_id);
CREATE INDEX IF NOT EXISTS idx_user_accessibility_preferences_user ON user_accessibility_preferences(user_id, tenant_id);
CREATE INDEX IF NOT EXISTS idx_system_health_metrics_tenant ON system_health_metrics(tenant_id);
CREATE INDEX IF NOT EXISTS idx_system_health_metrics_type ON system_health_metrics(metric_type);
CREATE INDEX IF NOT EXISTS idx_reminder_schedule_tenant ON reminder_schedule(tenant_id);
CREATE INDEX IF NOT EXISTS idx_reminder_schedule_status ON reminder_schedule(status) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_department_presets_level ON department_presets(institution_level);
CREATE INDEX IF NOT EXISTS idx_role_hierarchy_level ON role_hierarchy(role_level);
CREATE INDEX IF NOT EXISTS idx_user_security_settings_user ON user_security_settings(user_id, tenant_id);
CREATE INDEX IF NOT EXISTS idx_security_events_tenant ON security_events(tenant_id);
CREATE INDEX IF NOT EXISTS idx_security_events_severity ON security_events(severity);
CREATE INDEX IF NOT EXISTS idx_security_events_resolved ON security_events(resolved) WHERE resolved = false;
CREATE INDEX IF NOT EXISTS idx_shared_resources_owner ON shared_resources(owner_tenant_id);
CREATE INDEX IF NOT EXISTS idx_shared_resources_published ON shared_resources(is_published) WHERE is_published = true;
CREATE INDEX IF NOT EXISTS idx_resource_permissions_resource ON resource_permissions(resource_id);
CREATE INDEX IF NOT EXISTS idx_resource_usage_log_resource ON resource_usage_log(resource_id);
CREATE INDEX IF NOT EXISTS idx_resource_usage_log_user ON resource_usage_log(user_id);
CREATE INDEX IF NOT EXISTS idx_offline_pack_downloads_pack ON offline_pack_downloads(pack_id);
CREATE INDEX IF NOT EXISTS idx_offline_pack_downloads_user ON offline_pack_downloads(user_id);
CREATE INDEX IF NOT EXISTS idx_pwa_installations_user ON pwa_installations(user_id, tenant_id);
CREATE INDEX IF NOT EXISTS idx_payment_plans_student ON payment_plans(student_id);
CREATE INDEX IF NOT EXISTS idx_payment_plans_status ON payment_plans(status);
CREATE INDEX IF NOT EXISTS idx_pricing_tiers_active ON pricing_tiers(is_active) WHERE is_active = true;

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

ALTER TABLE translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE supported_locales ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_locale_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE country_presets ENABLE ROW LEVEL SECURITY;
ALTER TABLE country_calendar_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_accessibility_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_health_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE reminder_schedule ENABLE ROW LEVEL SECURITY;
ALTER TABLE department_presets ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_hierarchy ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_security_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE shared_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE resource_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE resource_usage_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE offline_pack_downloads ENABLE ROW LEVEL SECURITY;
ALTER TABLE pwa_installations ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE pricing_tiers ENABLE ROW LEVEL SECURITY;

-- Basic tenant isolation policies
CREATE POLICY "Users can view translations in tenant" ON translations
    FOR SELECT USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can manage translations in tenant" ON translations
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can view supported locales in tenant" ON supported_locales
    FOR SELECT USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can manage supported locales in tenant" ON supported_locales
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can view own locale preferences" ON user_locale_preferences
    FOR SELECT USING (user_id = auth.uid() OR tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can manage own locale preferences" ON user_locale_preferences
    FOR ALL USING (user_id = auth.uid());

CREATE POLICY "Users can view country presets" ON country_presets
    FOR SELECT USING (true); -- Public read access

CREATE POLICY "Users can view country calendar settings in tenant" ON country_calendar_settings
    FOR SELECT USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can manage country calendar settings in tenant" ON country_calendar_settings
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can view own accessibility preferences" ON user_accessibility_preferences
    FOR SELECT USING (user_id = auth.uid() OR tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can manage own accessibility preferences" ON user_accessibility_preferences
    FOR ALL USING (user_id = auth.uid());

CREATE POLICY "Users can view system health metrics in tenant" ON system_health_metrics
    FOR SELECT USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can view reminder schedule in tenant" ON reminder_schedule
    FOR SELECT USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can manage reminder schedule in tenant" ON reminder_schedule
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can view department presets" ON department_presets
    FOR SELECT USING (true); -- Public read access

CREATE POLICY "Users can view role hierarchy" ON role_hierarchy
    FOR SELECT USING (true); -- Public read access

CREATE POLICY "Users can view own security settings" ON user_security_settings
    FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Users can manage own security settings" ON user_security_settings
    FOR ALL USING (user_id = auth.uid());

CREATE POLICY "Users can view security events in tenant" ON security_events
    FOR SELECT USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can view shared resources" ON shared_resources
    FOR SELECT USING (is_published = true OR owner_tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can manage shared resources in tenant" ON shared_resources
    FOR ALL USING (owner_tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can view resource permissions" ON resource_permissions
    FOR SELECT USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can manage resource permissions" ON resource_permissions
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can view resource usage log in tenant" ON resource_usage_log
    FOR SELECT USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can view offline pack downloads" ON offline_pack_downloads
    FOR SELECT USING (user_id = auth.uid() OR tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can manage own offline pack downloads" ON offline_pack_downloads
    FOR ALL USING (user_id = auth.uid());

CREATE POLICY "Users can view own PWA installations" ON pwa_installations
    FOR SELECT USING (user_id = auth.uid() OR tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can manage own PWA installations" ON pwa_installations
    FOR ALL USING (user_id = auth.uid());

CREATE POLICY "Users can view payment plans in tenant" ON payment_plans
    FOR SELECT USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can manage payment plans in tenant" ON payment_plans
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can view pricing tiers" ON pricing_tiers
    FOR SELECT USING (is_active = true); -- Public read access for active tiers

-- ============================================================================
-- TRIGGERS
-- ============================================================================

CREATE TRIGGER update_translations_updated_at BEFORE UPDATE ON translations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_locale_preferences_updated_at BEFORE UPDATE ON user_locale_preferences
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_country_presets_updated_at BEFORE UPDATE ON country_presets
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_country_calendar_settings_updated_at BEFORE UPDATE ON country_calendar_settings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_accessibility_preferences_updated_at BEFORE UPDATE ON user_accessibility_preferences
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_reminder_schedule_updated_at BEFORE UPDATE ON reminder_schedule
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_department_presets_updated_at BEFORE UPDATE ON department_presets
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_role_hierarchy_updated_at BEFORE UPDATE ON role_hierarchy
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_security_settings_updated_at BEFORE UPDATE ON user_security_settings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_shared_resources_updated_at BEFORE UPDATE ON shared_resources
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_payment_plans_updated_at BEFORE UPDATE ON payment_plans
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_pricing_tiers_updated_at BEFORE UPDATE ON pricing_tiers
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- SUBSCRIPTION ADDONS (if not already created)
-- ============================================================================

-- Subscription addons table
CREATE TABLE IF NOT EXISTS subscription_addons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    subscription_id UUID REFERENCES tenant_subscription(id) ON DELETE CASCADE,
    addon_key TEXT NOT NULL,
    addon_name TEXT NOT NULL,
    price_monthly NUMERIC(10,2) NOT NULL,
    price_annual NUMERIC(10,2),
    currency TEXT DEFAULT 'KES',
    quantity INTEGER DEFAULT 1,
    status TEXT DEFAULT 'active', -- 'active', 'cancelled', 'expired'
    started_at TIMESTAMPTZ DEFAULT NOW(),
    cancelled_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_subscription_addons_tenant_id ON subscription_addons(tenant_id);
CREATE INDEX IF NOT EXISTS idx_subscription_addons_subscription_id ON subscription_addons(subscription_id);

ALTER TABLE subscription_addons ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view subscription addons in tenant" ON subscription_addons
    FOR SELECT USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can manage subscription addons in tenant" ON subscription_addons
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE TRIGGER update_subscription_addons_updated_at BEFORE UPDATE ON subscription_addons
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- INITIAL DATA
-- ============================================================================

-- Insert default role hierarchy
INSERT INTO role_hierarchy (role, role_level, display_name, description) VALUES
    ('student', 10, 'Student', 'Basic student access'),
    ('parent', 20, 'Parent', 'Parent/guardian access'),
    ('teacher', 30, 'Teacher', 'Teaching staff access'),
    ('hod', 40, 'Head of Department', 'Department head access'),
    ('finance_officer', 50, 'Finance Officer', 'Financial management access'),
    ('exam_officer', 60, 'Exam Officer', 'Examination management access'),
    ('admin', 70, 'School Admin', 'School administration access'),
    ('principal', 80, 'Principal', 'School principal access'),
    ('owner', 90, 'Owner', 'Organization owner access'),
    ('platform_admin', 100, 'Platform Admin', 'Platform administration access')
ON CONFLICT (role) DO NOTHING;

-- Insert default pricing tiers
INSERT INTO pricing_tiers (name, display_name, price_monthly, price_annual, currency, max_students, features, is_active, display_order) VALUES
    ('free', 'Free', 0, 0, 'KES', 50, ARRAY['basic_features'], true, 1),
    ('basic', 'Basic', 5000, 50000, 'KES', 200, ARRAY['basic_features', 'reports'], true, 2),
    ('pro', 'Pro', 15000, 150000, 'KES', 1000, ARRAY['basic_features', 'reports', 'analytics', 'integrations'], true, 3),
    ('enterprise', 'Enterprise', 50000, 500000, 'KES', NULL, ARRAY['all_features', 'custom_integrations', 'priority_support'], true, 4)
ON CONFLICT (name) DO NOTHING;

DO $$ BEGIN
    RAISE NOTICE '✓ All optional tables migration applied successfully';
END $$;

