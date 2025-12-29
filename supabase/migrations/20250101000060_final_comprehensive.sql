-- =====================================================
-- Migration #60: Complete Remaining Tables
-- =====================================================
-- Description: All final missing tables from blueprint
-- Tables: subject_assignments, assessment_types, exam management suite
-- Version: 1.0
-- Date: 2025-01-17
-- =====================================================

-- Subject Assignments table (Not same as class_subjects - this is teacher assignments)
CREATE TABLE IF NOT EXISTS subject_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    class_id UUID NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    teacher_user_id UUID NOT NULL REFERENCES users(id),
    academic_year_id UUID NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    term_id UUID REFERENCES terms(id) ON DELETE SET NULL,
    assigned_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_subject_assignments_teacher ON subject_assignments(teacher_user_id);
CREATE INDEX IF NOT EXISTS idx_subject_assignments_class ON subject_assignments(class_id);

COMMENT ON TABLE subject_assignments IS 'Teacher assignments to subjects per class';

-- Assessment Types table
CREATE TABLE IF NOT EXISTS assessment_types (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    code VARCHAR(50) NOT NULL,
    category VARCHAR(50) CHECK (category IN ('cat', 'assignment', 'exam', 'project', 'practical', 'quiz')) NOT NULL,
    default_weight DECIMAL(5, 2) CHECK (default_weight >= 0 AND default_weight <= 100),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(tenant_id, organization_id, code)
);

CREATE INDEX IF NOT EXISTS idx_assessment_types_tenant ON assessment_types(tenant_id);

COMMENT ON TABLE assessment_types IS 'Assessment type definitions (CAT, Exam, etc.)';

-- TERTIARY EXAM MANAGEMENT--

-- Exam Periods
CREATE TABLE IF NOT EXISTS exam_periods (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    semester_id UUID NOT NULL REFERENCES semesters(id) ON DELETE CASCADE,
    exam_period_name VARCHAR(255) NOT NULL,
    exam_type VARCHAR(50) DEFAULT 'regular' CHECK (exam_type IN ('regular', 'supplementary', 'special', 'retake')) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    registration_start DATE NOT NULL,
    registration_end DATE NOT NULL,
    status VARCHAR(50) DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'registration_open', 'registration_closed', 'in_progress', 'completed')) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    CHECK (end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_exam_periods_semester ON exam_periods(semester_id);

COMMENT ON TABLE exam_periods IS 'Examination periods for tertiary institutions';

-- Student Exam Registrations
CREATE TABLE IF NOT EXISTS student_exam_registrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    exam_period_id UUID NOT NULL REFERENCES exam_periods(id) ON DELETE CASCADE,
    student_course_registration_id UUID NOT NULL REFERENCES student_course_registrations(id) ON DELETE CASCADE,
    student_program_enrollment_id UUID NOT NULL REFERENCES student_program_enrollments(id) ON DELETE CASCADE,
    registration_date TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    exam_fee DECIMAL(10, 2) DEFAULT 0,
    payment_status VARCHAR(50) DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'waived')),
    special_arrangements JSONB,
    status VARCHAR(50) DEFAULT 'registered' CHECK (status IN ('registered', 'approved', 'denied', 'canceled', 'sat', 'absent', 'deferred')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(exam_period_id, student_course_registration_id)
);

CREATE INDEX IF NOT EXISTS idx_student_exam_registrations_period ON student_exam_registrations(exam_period_id);

COMMENT ON TABLE student_exam_registrations IS 'Student exam registration records';

-- Exam Timetable (note: different from exam_timetable_entries which is K-12)
CREATE TABLE IF NOT EXISTS tertiary_exam_timetable (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    exam_period_id UUID NOT NULL REFERENCES exam_periods(id) ON DELETE CASCADE,
    course_offering_id UUID NOT NULL REFERENCES course_offerings(id) ON DELETE CASCADE,
    exam_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
    exam_code VARCHAR(100),
    instructions TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(exam_period_id, course_offering_id)
);

CREATE INDEX IF NOT EXISTS idx_tertiary_exam_timetable_period ON tertiary_exam_timetable(exam_period_id);

COMMENT ON TABLE tertiary_exam_timetable IS 'Centralized exam timetable for tertiary (different from exam_timetable_entries)';

-- Exam Venues
CREATE TABLE IF NOT EXISTS exam_venues (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    venue_name VARCHAR(255) NOT NULL,
    venue_code VARCHAR(50) NOT NULL,
    capacity INTEGER NOT NULL CHECK (capacity > 0),
    facilities JSONB,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(tenant_id, organization_id, venue_code)
);

CREATE INDEX IF NOT EXISTS idx_exam_venues_org ON exam_venues(organization_id);

COMMENT ON TABLE exam_venues IS 'Exam venues and halls';

-- Exam Venue Allocations
CREATE TABLE IF NOT EXISTS exam_venue_allocations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    tertiary_exam_timetable_id UUID NOT NULL REFERENCES tertiary_exam_timetable(id) ON DELETE CASCADE,
    exam_venue_id UUID NOT NULL REFERENCES exam_venues(id) ON DELETE CASCADE,
    students_allocated INTEGER NOT NULL CHECK (students_allocated > 0),
    seat_arrangement JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_exam_venue_allocations_venue ON exam_venue_allocations(exam_venue_id);

COMMENT ON TABLE exam_venue_allocations IS 'Venue allocations for exams';

-- Exam Invigilators (renamed to avoid conflicts)
CREATE TABLE IF NOT EXISTS tertiary_exam_invigilators (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    tertiary_exam_timetable_id UUID NOT NULL REFERENCES tertiary_exam_timetable(id) ON DELETE CASCADE,
    exam_venue_id UUID REFERENCES exam_venues(id) ON DELETE SET NULL,
    staff_id UUID NOT NULL REFERENCES staff(id),
    invigilator_role VARCHAR(50) CHECK (invigilator_role IN ('chief', 'assistant', 'relief')) NOT NULL,
    assigned_date TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    status VARCHAR(50) DEFAULT 'assigned' CHECK (status IN ('assigned', 'confirmed', 'declined', 'replaced')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tertiary_exam_invigilators_staff ON tertiary_exam_invigilators(staff_id);

COMMENT ON TABLE tertiary_exam_invigilators IS 'Exam invigilator assignments for tertiary';

-- Triggers (with safety checks)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_subject_assignments_updated_at') THEN
        CREATE TRIGGER update_subject_assignments_updated_at BEFORE UPDATE ON subject_assignments
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_assessment_types_updated_at') THEN
        CREATE TRIGGER update_assessment_types_updated_at BEFORE UPDATE ON assessment_types
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_exam_periods_updated_at') THEN
        CREATE TRIGGER update_exam_periods_updated_at BEFORE UPDATE ON exam_periods
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_student_exam_registrations_updated_at') THEN
        CREATE TRIGGER update_student_exam_registrations_updated_at BEFORE UPDATE ON student_exam_registrations
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_tertiary_exam_timetable_updated_at') THEN
        CREATE TRIGGER update_tertiary_exam_timetable_updated_at BEFORE UPDATE ON tertiary_exam_timetable
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_exam_venues_updated_at') THEN
        CREATE TRIGGER update_exam_venues_updated_at BEFORE UPDATE ON exam_venues
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_exam_venue_allocations_updated_at') THEN
        CREATE TRIGGER update_exam_venue_allocations_updated_at BEFORE UPDATE ON exam_venue_allocations
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_tertiary_exam_invigilators_updated_at') THEN
        CREATE TRIGGER update_tertiary_exam_invigilators_updated_at BEFORE UPDATE ON tertiary_exam_invigilators
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
END $$;


