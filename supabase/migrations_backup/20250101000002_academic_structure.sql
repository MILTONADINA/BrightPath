-- =====================================================
-- BrightPath - Academic Structure Tables
-- =====================================================
-- Description: Academic years, terms, grade levels, classes, and subjects
-- Version: 1.0
-- Date: 2025-01-01
-- =====================================================

-- =====================================================
-- ACADEMIC STRUCTURE TABLES
-- =====================================================

-- Academic Years table
CREATE TABLE academic_years (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_current BOOLEAN DEFAULT FALSE NOT NULL,
    status VARCHAR(50) NOT NULL CHECK (status IN ('upcoming', 'active', 'completed', 'archived')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(tenant_id, name)
);

CREATE INDEX idx_academic_years_tenant ON academic_years(tenant_id);
CREATE INDEX idx_academic_years_current ON academic_years(tenant_id, is_current) WHERE is_current = TRUE;

-- Terms table (within academic years)
CREATE TABLE terms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    academic_year_id UUID NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    number INTEGER NOT NULL CHECK (number >= 1 AND number <= 4),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_current BOOLEAN DEFAULT FALSE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(academic_year_id, number)
);

CREATE INDEX idx_terms_tenant ON terms(tenant_id);
CREATE INDEX idx_terms_academic_year ON terms(academic_year_id);
CREATE INDEX idx_terms_current ON terms(academic_year_id, is_current) WHERE is_current = TRUE;

-- Grade Levels table
CREATE TABLE grade_levels (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    code VARCHAR(20) NOT NULL,
    level INTEGER NOT NULL CHECK (level >= 0 AND level <= 20),
    education_level VARCHAR(50) NOT NULL CHECK (education_level IN ('pre_primary', 'primary', 'secondary', 'tertiary', 'tvet')),
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(tenant_id, organization_id, code)
);

CREATE INDEX idx_grade_levels_tenant ON grade_levels(tenant_id);
CREATE INDEX idx_grade_levels_org ON grade_levels(organization_id);
CREATE INDEX idx_grade_levels_active ON grade_levels(tenant_id, is_active) WHERE is_active = TRUE;

-- Classes table (sections within grade levels)
CREATE TABLE classes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    academic_year_id UUID NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    grade_level_id UUID NOT NULL REFERENCES grade_levels(id) ON DELETE RESTRICT,
    name VARCHAR(100) NOT NULL,
    code VARCHAR(50),
    class_teacher_id UUID, -- will reference staff.id (added later)
    capacity INTEGER DEFAULT 40 CHECK (capacity > 0),
    room_number VARCHAR(50),
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(tenant_id, academic_year_id, name)
);

CREATE INDEX idx_classes_tenant ON classes(tenant_id);
CREATE INDEX idx_classes_org ON classes(organization_id);
CREATE INDEX idx_classes_academic_year ON classes(academic_year_id);
CREATE INDEX idx_classes_grade_level ON classes(grade_level_id);
CREATE INDEX idx_classes_active ON classes(tenant_id, is_active) WHERE is_active = TRUE;

-- Subjects table
CREATE TABLE subjects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    code VARCHAR(50) NOT NULL,
    description TEXT,
    category VARCHAR(50) CHECK (category IN ('core', 'elective', 'co-curricular')),
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(tenant_id, code)
);

CREATE INDEX idx_subjects_tenant ON subjects(tenant_id);
CREATE INDEX idx_subjects_active ON subjects(tenant_id, is_active) WHERE is_active = TRUE;

-- Subject-Class assignments (which subjects are taught in which classes)
CREATE TABLE class_subjects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    class_id UUID NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    teacher_id UUID, -- will reference staff.id
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(class_id, subject_id)
);

CREATE INDEX idx_class_subjects_class ON class_subjects(class_id);
CREATE INDEX idx_class_subjects_subject ON class_subjects(subject_id);
CREATE INDEX idx_class_subjects_teacher ON class_subjects(teacher_id);

-- Auto-update triggers
CREATE TRIGGER update_academic_years_updated_at BEFORE UPDATE ON academic_years
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_terms_updated_at BEFORE UPDATE ON terms
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_grade_levels_updated_at BEFORE UPDATE ON grade_levels
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_classes_updated_at BEFORE UPDATE ON classes
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_subjects_updated_at BEFORE UPDATE ON subjects
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Table comments
COMMENT ON TABLE academic_years IS 'Academic years for organizing school calendar';
COMMENT ON TABLE terms IS 'Terms/semesters within academic years';
COMMENT ON TABLE grade_levels IS 'Grade levels (Grade 1, Form 4, Year 1, etc.)';
COMMENT ON TABLE classes IS 'Specific class sections within grade levels';
COMMENT ON TABLE subjects IS 'Academic subjects taught in school';
COMMENT ON TABLE class_subjects IS 'Subject assignments to classes with teachers';



