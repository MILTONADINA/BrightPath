-- =====================================================
-- Migration #47: Tertiary Education Extensions
-- =====================================================
-- Description: Faculties, semesters, and research project tracking
-- Tables: faculties, semesters, research_projects
-- Version: 1.0
-- Date: 2025-01-17
-- =====================================================

-- Faculties table (Top-level academic units)
CREATE TABLE IF NOT EXISTS faculties (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    faculty_name VARCHAR(255) NOT NULL,
    faculty_code VARCHAR(50) NOT NULL,
    dean_id UUID REFERENCES staff(id) ON DELETE SET NULL,
    description TEXT,
    established_year INTEGER,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(tenant_id, organization_id, faculty_code)
);

CREATE INDEX IF NOT EXISTS idx_faculties_tenant ON faculties(tenant_id);
CREATE INDEX IF NOT EXISTS idx_faculties_org ON faculties(organization_id);
CREATE INDEX IF NOT EXISTS idx_faculties_dean ON faculties(dean_id);

COMMENT ON TABLE faculties IS 'Top-level academic units (Faculty of Science, Engineering, etc.)';

-- Semesters table
CREATE TABLE IF NOT EXISTS semesters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    academic_year_id UUID NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    semester_name VARCHAR(255) NOT NULL,
    semester_number INTEGER NOT NULL CHECK (semester_number > 0),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    registration_start DATE NOT NULL,
    registration_end DATE NOT NULL,
    add_drop_deadline DATE NOT NULL,
    is_current BOOLEAN DEFAULT FALSE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    CHECK (end_date > start_date),
    CHECK (registration_end >= registration_start),
    UNIQUE(tenant_id, academic_year_id, semester_number)
);

CREATE INDEX IF NOT EXISTS idx_semesters_tenant ON semesters(tenant_id);
CREATE INDEX IF NOT EXISTS idx_semesters_year ON semesters(academic_year_id);
CREATE INDEX IF NOT EXISTS idx_semesters_current ON semesters(tenant_id) WHERE is_current = TRUE;

COMMENT ON TABLE semesters IS 'Academic semesters for tertiary institutions';

-- Research Projects table (Theses, Dissertations)
CREATE TABLE IF NOT EXISTS research_projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_program_enrollment_id UUID NOT NULL REFERENCES student_program_enrollments(id) ON DELETE CASCADE,
    title VARCHAR(500) NOT NULL,
    abstract TEXT,
    research_type VARCHAR(50) NOT NULL CHECK (research_type IN ('thesis', 'dissertation', 'project', 'capstone')),
    supervisor_id UUID NOT NULL REFERENCES staff(id),
    co_supervisor_id UUID REFERENCES staff(id),
    status VARCHAR(50) DEFAULT 'proposal' CHECK (status IN ('proposal', 'ongoing', 'submitted', 'under_review', 'corrections', 'approved', 'published')),
    proposal_date DATE,
    submission_date DATE,
    defense_date DATE,
    approval_date DATE,
    document_url TEXT,
    keywords VARCHAR(100)[],
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_research_projects_tenant ON research_projects(tenant_id);
CREATE INDEX IF NOT EXISTS idx_research_projects_student ON research_projects(student_program_enrollment_id);
CREATE INDEX IF NOT EXISTS idx_research_projects_supervisor ON research_projects(supervisor_id);
CREATE INDEX IF NOT EXISTS idx_research_projects_status ON research_projects(status);

COMMENT ON TABLE research_projects IS 'Research projects, theses, and dissertations for postgraduate students';

-- Auto-update triggers
DROP TRIGGER IF EXISTS update_faculties_updated_at ON faculties;
CREATE TRIGGER update_faculties_updated_at BEFORE UPDATE ON faculties
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_semesters_updated_at ON semesters;
CREATE TRIGGER update_semesters_updated_at BEFORE UPDATE ON semesters
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_research_projects_updated_at ON research_projects;
CREATE TRIGGER update_research_projects_updated_at BEFORE UPDATE ON research_projects
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


