-- =====================================================
-- BrightPath - Tertiary Education Tables
-- =====================================================
-- Description: Programs, courses, registration, transcripts for universities/colleges
-- Version: 1.0
-- Date: 2025-01-01
-- =====================================================

-- =====================================================
-- TERTIARY EDUCATION TABLES
-- =====================================================

-- Programs table (degree/diploma programs)
CREATE TABLE programs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    program_code VARCHAR(50) NOT NULL,
    program_name VARCHAR(255) NOT NULL,
    program_type VARCHAR(50) NOT NULL 
        CHECK (program_type IN ('certificate', 'diploma', 'associate_degree', 'bachelors', 'masters', 'doctorate', 'postgraduate_diploma')),
    faculty VARCHAR(255),
    department VARCHAR(255),
    duration_years DECIMAL(3, 1) NOT NULL,
    credit_hours_required INTEGER,
    description TEXT,
    admission_requirements TEXT,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(tenant_id, program_code)
);

CREATE INDEX idx_programs_tenant ON programs(tenant_id);
CREATE INDEX idx_programs_org ON programs(organization_id, is_active);

-- Courses table (individual courses/units)
CREATE TABLE courses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    course_code VARCHAR(50) NOT NULL,
    course_name VARCHAR(255) NOT NULL,
    description TEXT,
    credit_hours INTEGER NOT NULL CHECK (credit_hours > 0),
    theory_hours INTEGER DEFAULT 0,
    practical_hours INTEGER DEFAULT 0,
    level INTEGER NOT NULL CHECK (level >= 100 AND level <= 900),
    is_elective BOOLEAN DEFAULT FALSE NOT NULL,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(tenant_id, course_code)
);

CREATE INDEX idx_courses_tenant ON courses(tenant_id);
CREATE INDEX idx_courses_level ON courses(level, is_active);

-- Program Courses junction (courses that belong to programs)
CREATE TABLE program_courses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    program_id UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    year_level INTEGER NOT NULL CHECK (year_level >= 1),
    semester INTEGER NOT NULL CHECK (semester >= 1 AND semester <= 3),
    is_core BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(program_id, course_id)
);

CREATE INDEX idx_program_courses_program ON program_courses(program_id);
CREATE INDEX idx_program_courses_course ON program_courses(course_id);

-- Course Prerequisites
CREATE TABLE course_prerequisites (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    prerequisite_course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    is_mandatory BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(course_id, prerequisite_course_id),
    CHECK (course_id != prerequisite_course_id)
);

CREATE INDEX idx_course_prerequisites_course ON course_prerequisites(course_id);

-- Course Offerings table (course instances per semester)
CREATE TABLE course_offerings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    academic_year_id UUID NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    semester INTEGER NOT NULL CHECK (semester >= 1 AND semester <= 3),
    lecturer_id UUID REFERENCES staff(id) ON DELETE SET NULL,
    max_enrollment INTEGER,
    current_enrollment INTEGER DEFAULT 0,
    venue VARCHAR(255),
    schedule_details TEXT,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_course_offerings_tenant ON course_offerings(tenant_id);
CREATE INDEX idx_course_offerings_course ON course_offerings(course_id, academic_year_id, semester);
CREATE INDEX idx_course_offerings_lecturer ON course_offerings(lecturer_id);

-- Student Program Enrollments
CREATE TABLE student_program_enrollments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    program_id UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
    admission_year INTEGER NOT NULL,
    expected_completion_year INTEGER NOT NULL,
    registration_number VARCHAR(100) NOT NULL,
    current_year_level INTEGER DEFAULT 1,
    current_semester INTEGER DEFAULT 1,
    status VARCHAR(50) NOT NULL DEFAULT 'active' 
        CHECK (status IN ('active', 'on_leave', 'suspended', 'graduated', 'withdrawn', 'deferred')),
    cumulative_gpa DECIMAL(4, 2),
    total_credits_earned INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(tenant_id, registration_number)
);

CREATE INDEX idx_student_program_enrollments_student ON student_program_enrollments(student_id);
CREATE INDEX idx_student_program_enrollments_program ON student_program_enrollments(program_id, status);

-- Student Course Registrations
CREATE TABLE student_course_registrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    course_offering_id UUID NOT NULL REFERENCES course_offerings(id) ON DELETE CASCADE,
    enrollment_id UUID NOT NULL REFERENCES student_program_enrollments(id) ON DELETE CASCADE,
    registration_date DATE NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'registered' 
        CHECK (status IN ('registered', 'attending', 'dropped', 'withdrawn', 'completed')),
    grade VARCHAR(5),
    grade_points DECIMAL(4, 2),
    marks DECIMAL(5, 2),
    remarks TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(student_id, course_offering_id)
);

CREATE INDEX idx_student_course_registrations_student ON student_course_registrations(student_id);
CREATE INDEX idx_student_course_registrations_offering ON student_course_registrations(course_offering_id);

-- Transcripts table (semester/cumulative grade summaries)
CREATE TABLE transcripts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    enrollment_id UUID NOT NULL REFERENCES student_program_enrollments(id) ON DELETE CASCADE,
    academic_year_id UUID NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    semester INTEGER NOT NULL,
    semester_gpa DECIMAL(4, 2),
    cumulative_gpa DECIMAL(4, 2),
    credits_attempted INTEGER DEFAULT 0,
    credits_earned INTEGER DEFAULT 0,
    is_finalized BOOLEAN DEFAULT FALSE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(enrollment_id, academic_year_id, semester)
);

CREATE INDEX idx_transcripts_enrollment ON transcripts(enrollment_id);

-- Auto-update triggers
CREATE TRIGGER update_programs_updated_at BEFORE UPDATE ON programs
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_courses_updated_at BEFORE UPDATE ON courses
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_course_offerings_updated_at BEFORE UPDATE ON course_offerings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_student_program_enrollments_updated_at BEFORE UPDATE ON student_program_enrollments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_student_course_registrations_updated_at BEFORE UPDATE ON student_course_registrations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_transcripts_updated_at BEFORE UPDATE ON transcripts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

COMMENT ON TABLE programs IS 'Academic programs (degrees/diplomas)';
COMMENT ON TABLE courses IS 'Individual courses/units';
COMMENT ON TABLE course_offerings IS 'Course instances per semester';
COMMENT ON TABLE student_program_enrollments IS 'Student program registrations';
COMMENT ON TABLE student_course_registrations IS 'Student course registrations';
COMMENT ON TABLE transcripts IS 'Academic transcripts with GPA';



