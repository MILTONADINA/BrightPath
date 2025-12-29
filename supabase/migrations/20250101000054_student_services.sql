-- =====================================================
-- Migration #54: Student Services Extensions
-- =====================================================
-- Description: Certificates, achievements, and counseling
-- Tables: student_certificates, student_achievements, counseling_sessions
-- Version: 1.0
-- Date: 2025-01-17
-- =====================================================

-- Student Certificates table
CREATE TABLE student_certificates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    certificate_type VARCHAR(100) NOT NULL CHECK (certificate_type IN ('graduation', 'completion', 'participation', 'achievement', 'conduct', 'transcript', 'other')),
    title VARCHAR(255) NOT NULL,
    description TEXT,
    issued_date DATE NOT NULL,
    issued_by UUID REFERENCES users(id),
    valid_until DATE,
    certificate_number VARCHAR(100),
    certificate_url TEXT,
    verification_code VARCHAR(100),
    is_verified BOOLEAN DEFAULT FALSE,
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_student_certificates_tenant ON student_certificates(tenant_id);
CREATE INDEX idx_student_certificates_student ON student_certificates(student_id);
CREATE INDEX idx_student_certificates_type ON student_certificates(certificate_type);
CREATE INDEX idx_student_certificates_number ON student_certificates(certificate_number);
CREATE INDEX idx_student_certificates_verification ON student_certificates(verification_code);

COMMENT ON TABLE student_certificates IS 'Certificates issued to students (graduation, achievement, etc.)';

-- Student Achievements table
CREATE TABLE student_achievements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    achievement_type VARCHAR(100) NOT NULL CHECK (achievement_type IN ('academic', 'sports', 'leadership', 'service', 'arts', 'behavior', 'attendance', 'other')),
    title VARCHAR(255) NOT NULL,
    description TEXT,
    achievement_date DATE NOT NULL,
    academic_year_id UUID REFERENCES academic_years(id),
    term_id UUID REFERENCES terms(id),
    awarded_by UUID REFERENCES users(id),
    award_name VARCHAR(255),
    competition_level VARCHAR(50) CHECK (competition_level IN ('class', 'school', 'regional', 'national', 'international')),
    position VARCHAR(50),
    points_earned INTEGER,
    certificate_url TEXT,
    is_public BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_student_achievements_tenant ON student_achievements(tenant_id);
CREATE INDEX idx_student_achievements_student ON student_achievements(student_id);
CREATE INDEX idx_student_achievements_type ON student_achievements(achievement_type);
CREATE INDEX idx_student_achievements_date ON student_achievements(achievement_date DESC);

COMMENT ON TABLE student_achievements IS 'Student awards, honors, and achievements';

-- Counseling Sessions table
CREATE TABLE counseling_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    counselor_id UUID NOT NULL REFERENCES staff(id),
    session_type VARCHAR(50) CHECK (session_type IN ('individual', 'group', 'academic', 'behavioral', 'career', 'personal', 'crisis')),
    session_date DATE NOT NULL,
    session_time TIME,
    duration_minutes INTEGER,
    reason TEXT NOT NULL,
    notes TEXT,
    recommendations TEXT,
    follow_up_required BOOLEAN DEFAULT FALSE,
    follow_up_date DATE,
    status VARCHAR(50) DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'canceled', 'no_show')),
    parent_notified BOOLEAN DEFAULT FALSE,
    confidential BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_counseling_sessions_tenant ON counseling_sessions(tenant_id);
CREATE INDEX idx_counseling_sessions_student ON counseling_sessions(student_id);
CREATE INDEX idx_counseling_sessions_counselor ON counseling_sessions(counselor_id);
CREATE INDEX idx_counseling_sessions_date ON counseling_sessions(session_date DESC);
CREATE INDEX idx_counseling_sessions_status ON counseling_sessions(status);

COMMENT ON TABLE counseling_sessions IS 'Student counseling and guidance sessions';

-- Auto-update triggers
CREATE TRIGGER update_student_certificates_updated_at BEFORE UPDATE ON student_certificates
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_student_achievements_updated_at BEFORE UPDATE ON student_achievements
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_counseling_sessions_updated_at BEFORE UPDATE ON counseling_sessions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


