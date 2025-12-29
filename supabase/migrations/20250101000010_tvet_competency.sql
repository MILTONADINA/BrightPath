-- =====================================================
-- BrightPath - TVET & Competency-Based Assessment Tables
-- =====================================================
-- Description: TVET competency units, assessments, industry attachments
-- Version: 1.0
-- Date: 2025-01-01
-- =====================================================

-- =====================================================
-- TVET COMPETENCY TABLES
-- =====================================================

-- Competency Units table (individual competencies in a program)
CREATE TABLE competency_units (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    program_id UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
    unit_code VARCHAR(50) NOT NULL,
    unit_title VARCHAR(255) NOT NULL,
    description TEXT,
    theory_hours INTEGER DEFAULT 0,
    practical_hours INTEGER DEFAULT 0,
    total_hours INTEGER NOT NULL,
    level INTEGER NOT NULL CHECK (level >= 1 AND level <= 7), -- TVET level 1-7
    is_core BOOLEAN DEFAULT TRUE NOT NULL,
    learning_outcomes TEXT,
    assessment_criteria TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(tenant_id, unit_code)
);

CREATE INDEX idx_competency_units_program ON competency_units(program_id);

-- Competency Assessments table
CREATE TABLE competency_assessments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    unit_id UUID NOT NULL REFERENCES competency_units(id) ON DELETE CASCADE,
    enrollment_id UUID NOT NULL REFERENCES student_program_enrollments(id) ON DELETE CASCADE,
    theory_result VARCHAR(50) CHECK (theory_result IN ('competent', 'not_yet_competent')),
    practical_result VARCHAR(50) CHECK (practical_result IN ('competent', 'not_yet_competent')),
    overall_result VARCHAR(50) NOT NULL DEFAULT 'not_yet_competent' 
        CHECK (overall_result IN ('competent', 'not_yet_competent')),
    assessment_date DATE,
    assessor_id UUID NOT NULL REFERENCES staff(id),
    attempt_number INTEGER DEFAULT 1 CHECK (attempt_number >= 1),
    feedback TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_competency_assessments_student ON competency_assessments(student_id);
CREATE INDEX idx_competency_assessments_unit ON competency_assessments(unit_id);
CREATE INDEX idx_competency_assessments_result ON competency_assessments(student_id, overall_result);

-- Industry Attachments table
CREATE TABLE industry_attachments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    enrollment_id UUID NOT NULL REFERENCES student_program_enrollments(id) ON DELETE CASCADE,
    company_name VARCHAR(255) NOT NULL,
    company_address TEXT,
    company_contact_person VARCHAR(255),
    company_contact_phone VARCHAR(20),
    company_contact_email VARCHAR(255),
    supervisor_name VARCHAR(255),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'pending' 
        CHECK (status IN ('pending', 'approved', 'ongoing', 'completed', 'terminated')),
    industry_supervisor_score DECIMAL(5, 2),
    institution_assessor_score DECIMAL(5, 2),
    final_score DECIMAL(5, 2),
    approved_by UUID REFERENCES users(id),
    approval_date DATE,
    completion_report TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_industry_attachments_student ON industry_attachments(student_id);
CREATE INDEX idx_industry_attachments_status ON industry_attachments(tenant_id, status);

-- Attachment Logbooks table
CREATE TABLE attachment_logbooks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    attachment_id UUID NOT NULL REFERENCES industry_attachments(id) ON DELETE CASCADE,
    entry_date DATE NOT NULL,
    week_number INTEGER CHECK (week_number >= 1),
    activities_description TEXT NOT NULL,
    skills_learned TEXT,
    supervisor_signature_url TEXT,
    supervisor_comments TEXT,
    uploaded_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_attachment_logbooks_attachment ON attachment_logbooks(attachment_id, entry_date DESC);

-- Auto-update triggers
CREATE TRIGGER update_competency_units_updated_at BEFORE UPDATE ON competency_units
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_competency_assessments_updated_at BEFORE UPDATE ON competency_assessments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_industry_attachments_updated_at BEFORE UPDATE ON industry_attachments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_attachment_logbooks_updated_at BEFORE UPDATE ON attachment_logbooks
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

COMMENT ON TABLE competency_units IS 'TVET competency units in programs';
COMMENT ON TABLE competency_assessments IS 'Competency-based assessment results';
COMMENT ON TABLE industry_attachments IS 'Industry work placements for TVET students';
COMMENT ON TABLE attachment_logbooks IS 'Daily logbooks from industry attachments';



