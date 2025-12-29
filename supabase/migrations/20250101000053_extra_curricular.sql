-- =====================================================
-- Migration #53: Extra-Curricular Activities
-- =====================================================
-- Description: Clubs, sports, activities and student participation
-- Tables: extra_curricular_activities, activity_participation, activity_sessions
-- Version: 1.0
-- Date: 2025-01-17
-- =====================================================

-- Extra-Curricular Activities table
CREATE TABLE extra_curricular_activities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    activity_name VARCHAR(255) NOT NULL,
    activity_type VARCHAR(50) NOT NULL CHECK (activity_type IN ('sports', 'club', 'society', 'music', 'drama', 'debate', 'arts', 'community_service', 'other')),
    description TEXT,
    coordinator_id UUID REFERENCES staff(id),
    meeting_schedule VARCHAR(255),
    location VARCHAR(255),
    max_members INTEGER,
    current_members_count INTEGER DEFAULT 0,
    academic_year_id UUID REFERENCES academic_years(id),
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'completed', 'suspended')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_extra_curricular_activities_tenant ON extra_curricular_activities(tenant_id);
CREATE INDEX idx_extra_curricular_activities_org ON extra_curricular_activities(organization_id);
CREATE INDEX idx_extra_curricular_activities_type ON extra_curricular_activities(activity_type);
CREATE INDEX idx_extra_curricular_activities_coordinator ON extra_curricular_activities(coordinator_id);

COMMENT ON TABLE extra_curricular_activities IS 'Clubs, sports teams, and extracurricular activities';

-- Activity Participation table
CREATE TABLE activity_participation (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    activity_id UUID NOT NULL REFERENCES extra_curricular_activities(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    academic_year_id UUID NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    joined_date DATE DEFAULT CURRENT_DATE NOT NULL,
    left_date DATE,
    role VARCHAR(100),
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'left', 'suspended')),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(activity_id, student_id, academic_year_id),
    CHECK (left_date IS NULL OR left_date >= joined_date)
);

CREATE INDEX idx_activity_participation_tenant ON activity_participation(tenant_id);
CREATE INDEX idx_activity_participation_activity ON activity_participation(activity_id);
CREATE INDEX idx_activity_participation_student ON activity_participation(student_id);
CREATE INDEX idx_activity_participation_year ON activity_participation(academic_year_id);

COMMENT ON TABLE activity_participation IS 'Student participation in extracurricular activities';

-- Activity Sessions table (for tracking events, competitions, performances)
CREATE TABLE activity_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    activity_id UUID NOT NULL REFERENCES extra_curricular_activities(id) ON DELETE CASCADE,
    session_type VARCHAR(50) CHECK (session_type IN ('practice', 'meeting', 'competition', 'performance', 'trip', 'workshop')),
    session_date DATE NOT NULL,
    session_time TIME,
    duration_minutes INTEGER,
    location VARCHAR(255),
    description TEXT,
    outcome TEXT,
    attendance_taken BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_activity_sessions_tenant ON activity_sessions(tenant_id);
CREATE INDEX idx_activity_sessions_activity ON activity_sessions(activity_id);
CREATE INDEX idx_activity_sessions_date ON activity_sessions(session_date DESC);

COMMENT ON TABLE activity_sessions IS 'Track activity meetings, practices, and events';

-- Auto-update triggers
CREATE TRIGGER update_extra_curricular_activities_updated_at BEFORE UPDATE ON extra_curricular_activities
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_activity_participation_updated_at BEFORE UPDATE ON activity_participation
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_activity_sessions_updated_at BEFORE UPDATE ON activity_sessions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


