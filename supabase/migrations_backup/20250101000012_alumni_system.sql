-- =====================================================
-- BrightPath - Alumni Management & System Tables
-- =====================================================
-- Description: Alumni tracking, audit logs, and system tables
-- Version: 1.0
-- Date: 2025-01-01
-- =====================================================

-- =====================================================
-- ALUMNI MANAGEMENT TABLES
-- =====================================================

-- Alumni table
CREATE TABLE alumni (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID UNIQUE NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    graduation_year INTEGER NOT NULL,
    degree_obtained VARCHAR(255),
    current_email VARCHAR(255),
    current_phone VARCHAR(20),
    current_city VARCHAR(255),
    current_country VARCHAR(2),
    linkedin_url TEXT,
    is_contactable BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_alumni_tenant ON alumni(tenant_id);
CREATE INDEX idx_alumni_graduation_year ON alumni(graduation_year DESC);

-- Alumni Employment table
CREATE TABLE alumni_employment (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    alumni_id UUID NOT NULL REFERENCES alumni(id) ON DELETE CASCADE,
    company_name VARCHAR(255) NOT NULL,
    job_title VARCHAR(255),
    industry VARCHAR(255),
    start_date DATE,
    end_date DATE,
    is_current BOOLEAN DEFAULT FALSE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_alumni_employment_alumni ON alumni_employment(alumni_id);

-- Alumni Events table
CREATE TABLE alumni_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    event_name VARCHAR(255) NOT NULL,
    description TEXT,
    event_date DATE NOT NULL,
    location VARCHAR(255),
    organizer_id UUID REFERENCES users(id),
    max_attendees INTEGER,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_alumni_events_tenant ON alumni_events(tenant_id, event_date DESC);

-- Alumni Event Registrations junction
CREATE TABLE alumni_event_registrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES alumni_events(id) ON DELETE CASCADE,
    alumni_id UUID NOT NULL REFERENCES alumni(id) ON DELETE CASCADE,
    registration_date TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    attendance_status VARCHAR(50) CHECK (attendance_status IN ('registered', 'attended', 'absent', 'canceled')),
    UNIQUE(event_id, alumni_id)
);

CREATE INDEX idx_alumni_event_registrations_event ON alumni_event_registrations(event_id);
CREATE INDEX idx_alumni_event_registrations_alumni ON alumni_event_registrations(alumni_id);

-- =====================================================
-- SYSTEM & AUDIT TABLES
-- =====================================================

-- Audit Logs table
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(255) NOT NULL,
    resource_type VARCHAR(100) NOT NULL,
    resource_id UUID,
    changes JSONB,
    ip_address INET,
    user_agent TEXT,
    status VARCHAR(50) NOT NULL CHECK (status IN ('success', 'failure')),
    error_message TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_audit_logs_tenant ON audit_logs(tenant_id, created_at DESC);
CREATE INDEX idx_audit_logs_user ON audit_logs(user_id, created_at DESC);
CREATE INDEX idx_audit_logs_resource ON audit_logs(resource_type, resource_id);
CREATE INDEX idx_audit_logs_action ON audit_logs(action, created_at DESC);

-- SMS/Email Logs table (for tracking communications)
CREATE TABLE communication_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL CHECK (type IN ('sms', 'email', 'push')),
    recipient_type VARCHAR(50) NOT NULL CHECK (recipient_type IN ('user', 'guardian', 'external')),
    recipient_id UUID,
    recipient_contact VARCHAR(255) NOT NULL,
    subject VARCHAR(500),
    message TEXT NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'pending' 
        CHECK (status IN ('pending', 'sent', 'delivered', 'failed', 'bounced')),
    provider VARCHAR(100),
    provider_message_id VARCHAR(255),
    cost DECIMAL(10, 4),
    sent_at TIMESTAMP WITH TIME ZONE,
    delivered_at TIMESTAMP WITH TIME ZONE,
    error_message TEXT,
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_communication_logs_tenant ON communication_logs(tenant_id, created_at DESC);
CREATE INDEX idx_communication_logs_recipient ON communication_logs(recipient_type, recipient_id);
CREATE INDEX idx_communication_logs_status ON communication_logs(status, created_at DESC);

-- System Settings table (key-value configuration store)
CREATE TABLE system_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    category VARCHAR(100) NOT NULL,
    key VARCHAR(100) NOT NULL,
    value JSONB NOT NULL,
    description TEXT,
    is_encrypted BOOLEAN DEFAULT FALSE NOT NULL,
    updated_by UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(tenant_id, category, key)
);

CREATE INDEX idx_system_settings_tenant ON system_settings(tenant_id, category);

-- Auto-update triggers
CREATE TRIGGER update_alumni_updated_at BEFORE UPDATE ON alumni
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_alumni_employment_updated_at BEFORE UPDATE ON alumni_employment
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_alumni_events_updated_at BEFORE UPDATE ON alumni_events
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_system_settings_updated_at BEFORE UPDATE ON system_settings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

COMMENT ON TABLE alumni IS 'Alumni/graduates tracking';
COMMENT ON TABLE alumni_employment IS 'Alumni career history';
COMMENT ON TABLE alumni_events IS 'Alumni events and reunions';
COMMENT ON TABLE audit_logs IS 'System audit trail for security and compliance';
COMMENT ON TABLE communication_logs IS 'SMS/Email communication tracking';
COMMENT ON TABLE system_settings IS 'System configuration key-value store';



