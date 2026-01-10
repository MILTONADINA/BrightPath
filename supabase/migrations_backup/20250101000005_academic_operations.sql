-- =====================================================
-- BrightPath - Academic Operations Tables
-- =====================================================
-- Description: Attendance tracking and grading/assessment system
-- Version: 1.0
-- Date: 2025-01-01
-- =====================================================

-- =====================================================
-- ATTENDANCE TABLES
-- =====================================================

-- Attendance Records table (master record per class per day)
CREATE TABLE attendance_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    class_id UUID NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    marked_by UUID NOT NULL REFERENCES users(id),
    marked_at TIMESTAMP WITH TIME ZONE NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'approved')),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(tenant_id, class_id, date)
);

CREATE INDEX idx_attendance_records_class ON attendance_records(class_id, date);
CREATE INDEX idx_attendance_records_date ON attendance_records(tenant_id, date DESC);
CREATE INDEX idx_attendance_records_status ON attendance_records(tenant_id, status);

-- Attendance Entries table (individual student attendance per record)
CREATE TABLE attendance_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    attendance_record_id UUID NOT NULL REFERENCES attendance_records(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    status VARCHAR(50) NOT NULL CHECK (status IN ('present', 'absent', 'late', 'excused')),
    arrival_time TIME,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(attendance_record_id, student_id)
);

CREATE INDEX idx_attendance_entries_record ON attendance_entries(attendance_record_id);
CREATE INDEX idx_attendance_entries_student ON attendance_entries(student_id);
CREATE INDEX idx_attendance_entries_status ON attendance_entries(tenant_id, student_id, status);

-- =====================================================
-- GRADING & ASSESSMENT TABLES
-- =====================================================

-- Assessments table (define assessment types: CATs, exams, assignments)
CREATE TABLE assessments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    term_id UUID REFERENCES terms(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    type VARCHAR(50) NOT NULL CHECK (type IN ('cat', 'exam', 'assignment', 'project', 'practical', 'quiz')),
    weight DECIMAL(5, 2) CHECK (weight >= 0 AND weight <= 1),
    max_marks INTEGER NOT NULL DEFAULT 100 CHECK (max_marks > 0),
    due_date DATE,
    is_published BOOLEAN DEFAULT FALSE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_assessments_tenant ON assessments(tenant_id);
CREATE INDEX idx_assessments_term ON assessments(term_id);
CREATE INDEX idx_assessments_published ON assessments(tenant_id, is_published);

-- Grades table (student scores for assessments)
CREATE TABLE grades (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    assessment_id UUID NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
    class_id UUID NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    term_id UUID NOT NULL REFERENCES terms(id) ON DELETE CASCADE,
    marks_obtained DECIMAL(6, 2) NOT NULL,
    max_marks INTEGER NOT NULL,
    percentage DECIMAL(5, 2) GENERATED ALWAYS AS ((marks_obtained / max_marks) * 100) STORED,
    letter_grade VARCHAR(5),
    points INTEGER,
    remarks TEXT,
    entered_by UUID NOT NULL REFERENCES users(id),
    entered_at TIMESTAMP WITH TIME ZONE NOT NULL,
    verified_by UUID REFERENCES users(id),
    verified_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(student_id, subject_id, assessment_id, term_id)
);

CREATE INDEX idx_grades_student ON grades(student_id, term_id);
CREATE INDEX idx_grades_class_subject ON grades(class_id, subject_id, assessment_id);
CREATE INDEX idx_grades_term ON grades(term_id);
CREATE INDEX idx_grades_assessment ON grades(assessment_id);

-- Grading Scales table (define grading systems per tenant/organization)
CREATE TABLE grading_scales (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    scale_type VARCHAR(50) NOT NULL CHECK (scale_type IN ('percentage', 'letter', 'points', 'competency')),
    min_percentage DECIMAL(5, 2) NOT NULL,
    max_percentage DECIMAL(5, 2) NOT NULL,
    letter_grade VARCHAR(5),
    grade_point DECIMAL(4, 2),
    description_text VARCHAR(255),
    is_passing BOOLEAN DEFAULT TRUE NOT NULL,
    display_order INTEGER NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_grading_scales_tenant ON grading_scales(tenant_id);
CREATE INDEX idx_grading_scales_org ON grading_scales(organization_id);

-- Auto-update triggers
CREATE TRIGGER update_attendance_records_updated_at BEFORE UPDATE ON attendance_records
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_attendance_entries_updated_at BEFORE UPDATE ON attendance_entries
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_assessments_updated_at BEFORE UPDATE ON assessments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_grades_updated_at BEFORE UPDATE ON grades
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_grading_scales_updated_at BEFORE UPDATE ON grading_scales
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Table comments
COMMENT ON TABLE attendance_records IS 'Daily attendance records per class';
COMMENT ON TABLE attendance_entries IS 'Individual student attendance entries';
COMMENT ON TABLE assessments IS 'Assessment definitions (exams, CATs, assignments)';
COMMENT ON TABLE grades IS 'Student grades for assessments';
COMMENT ON TABLE grading_scales IS 'Grading scale definitions (A-F, percentage ranges, etc.)';



