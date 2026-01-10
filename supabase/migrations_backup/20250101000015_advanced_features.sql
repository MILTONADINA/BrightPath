-- =====================================================
-- BrightPath - Advanced Features: Behavior, Houses, Exam Management
-- =====================================================
-- Description: Behavior tracking, house system, exam scheduling
-- Version: 1.0
-- Date: 2025-01-01
-- =====================================================

-- =====================================================
-- BEHAVIOR & DISCIPLINE TRACKING
-- =====================================================

-- Houses table (for schools with house system - British curriculum)
CREATE TABLE IF NOT EXISTS houses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    color VARCHAR(50),
    motto VARCHAR(255),
    house_master_id UUID REFERENCES staff(id) ON DELETE SET NULL,
    points_total INTEGER DEFAULT 0 NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(tenant_id, organization_id, name)
);

CREATE INDEX idx_houses_tenant ON houses(tenant_id);
CREATE INDEX idx_houses_org ON houses(organization_id);

-- Student house assignments
CREATE TABLE IF NOT EXISTS student_house_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    house_id UUID NOT NULL REFERENCES houses(id) ON DELETE CASCADE,
    academic_year_id UUID NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    role VARCHAR(50) CHECK (role IN ('member', 'prefect', 'captain', 'vice_captain')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(student_id, academic_year_id)
);

CREATE INDEX idx_student_houses_student ON student_house_assignments(student_id);
CREATE INDEX idx_student_houses_house ON student_house_assignments(house_id);

-- House points/merits
CREATE TABLE IF NOT EXISTS house_points (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    house_id UUID NOT NULL REFERENCES houses(id) ON DELETE CASCADE,
    student_id UUID REFERENCES students(id) ON DELETE SET NULL,
    points INTEGER NOT NULL,
    reason TEXT NOT NULL,
    category VARCHAR(50) CHECK (category IN ('academic', 'sports', 'conduct', 'service', 'arts', 'other')),
    awarded_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    awarded_date DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_house_points_house ON house_points(house_id);
CREATE INDEX idx_house_points_student ON house_points(student_id);
CREATE INDEX idx_house_points_date ON house_points(awarded_date);

-- Behavior incidents
CREATE TABLE IF NOT EXISTS behavior_incidents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    incident_type VARCHAR(50) NOT NULL CHECK (incident_type IN (
        'misconduct', 'fighting', 'bullying', 'disrespect', 'truancy', 
        'academic_dishonesty', 'substance_abuse', 'vandalism', 'theft', 'other'
    )),
    severity VARCHAR(50) NOT NULL CHECK (severity IN ('minor', 'moderate', 'major', 'severe')),
    incident_date DATE NOT NULL,
    location VARCHAR(255),
    description TEXT NOT NULL,
    witnesses TEXT,
    reported_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    status VARCHAR(50) DEFAULT 'reported' CHECK (status IN ('reported', 'investigating', 'resolved', 'escalated')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_behavior_incidents_student ON behavior_incidents(student_id);
CREATE INDEX idx_behavior_incidents_date ON behavior_incidents(incident_date);
CREATE INDEX idx_behavior_incidents_status ON behavior_incidents(tenant_id, status);
CREATE INDEX idx_behavior_incidents_severity ON behavior_incidents(severity);

-- Discipline actions
CREATE TABLE IF NOT EXISTS discipline_actions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    incident_id UUID NOT NULL REFERENCES behavior_incidents(id) ON DELETE CASCADE,
    action_type VARCHAR(50) NOT NULL CHECK (action_type IN (
        'warning', 'detention', 'suspension', 'expulsion', 'community_service', 
        'parent_conference', 'counseling', 'loss_of_privileges', 'other'
    )),
    action_date DATE NOT NULL,
    duration_days INTEGER,
    description TEXT,
    assigned_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    completed BOOLEAN DEFAULT FALSE,
    completion_date DATE,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_discipline_actions_incident ON discipline_actions(incident_id);
CREATE INDEX idx_discipline_actions_date ON discipline_actions(action_date);
CREATE INDEX idx_discipline_actions_completed ON discipline_actions(completed);

-- =====================================================
-- EXAM SCHEDULING & MANAGEMENT
-- =====================================================

-- Exam sessions (separate from regular timetable)
CREATE TABLE IF NOT EXISTS exam_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    academic_year_id UUID NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    term_id UUID REFERENCES terms(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    exam_type VARCHAR(50) CHECK (exam_type IN ('mid_term', 'end_term', 'mock', 'final', 'placement', 'national')),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    status VARCHAR(50) DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'ongoing', 'completed', 'canceled')),
    instructions TEXT,
    created_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_exam_sessions_tenant ON exam_sessions(tenant_id);
CREATE INDEX idx_exam_sessions_dates ON exam_sessions(start_date, end_date);
CREATE INDEX idx_exam_sessions_status ON exam_sessions(status);

-- Exam timetable entries
CREATE TABLE IF NOT EXISTS exam_timetable_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    exam_session_id UUID NOT NULL REFERENCES exam_sessions(id) ON DELETE CASCADE,
    subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    grade_level_id UUID REFERENCES grade_levels(id) ON DELETE CASCADE,
    exam_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    duration_minutes INTEGER NOT NULL,
    venue VARCHAR(255),
    max_candidates INTEGER,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_exam_timetable_session ON exam_timetable_entries(exam_session_id);
CREATE INDEX idx_exam_timetable_subject ON exam_timetable_entries(subject_id);
CREATE INDEX idx_exam_timetable_date ON exam_timetable_entries(exam_date);

-- Exam seating arrangements
CREATE TABLE IF NOT EXISTS exam_seating (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    exam_timetable_entry_id UUID NOT NULL REFERENCES exam_timetable_entries(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    room VARCHAR(255) NOT NULL,
    seat_number VARCHAR(50) NOT NULL,
    row_number INTEGER,
    column_number INTEGER,
    special_requirements TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(exam_timetable_entry_id, student_id),
    UNIQUE(exam_timetable_entry_id, room, seat_number)
);

CREATE INDEX idx_exam_seating_entry ON exam_seating(exam_timetable_entry_id);
CREATE INDEX idx_exam_seating_student ON exam_seating(student_id);
CREATE INDEX idx_exam_seating_room ON exam_seating(room);

-- Invigilator assignments
CREATE TABLE IF NOT EXISTS invigilator_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    exam_timetable_entry_id UUID NOT NULL REFERENCES exam_timetable_entries(id) ON DELETE CASCADE,
    staff_id UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    room VARCHAR(255) NOT NULL,
    role VARCHAR(50) DEFAULT 'invigilator' CHECK (role IN ('chief_invigilator', 'invigilator', 'relief')),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(exam_timetable_entry_id, staff_id)
);

CREATE INDEX idx_invigilator_entry ON invigilator_assignments(exam_timetable_entry_id);
CREATE INDEX idx_invigilator_staff ON invigilator_assignments(staff_id);

-- =====================================================
-- HEALTH SERVICES / CLINIC
-- =====================================================

-- Clinic visits
CREATE TABLE IF NOT EXISTS clinic_visits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    visit_date DATE NOT NULL DEFAULT CURRENT_DATE,
    visit_time TIME NOT NULL DEFAULT CURRENT_TIME,
    complaint TEXT NOT NULL,
    diagnosis TEXT,
    treatment TEXT,
    prescription TEXT,
    temperature DECIMAL(4, 1),
    blood_pressure VARCHAR(20),
    weight DECIMAL(5, 2),
    referred_to VARCHAR(255),
    return_to_class BOOLEAN DEFAULT TRUE,
    attended_by UUID REFERENCES users(id) ON DELETE SET NULL,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_clinic_visits_student ON clinic_visits(student_id);
CREATE INDEX idx_clinic_visits_date ON clinic_visits(visit_date);
CREATE INDEX idx_clinic_visits_attended_by ON clinic_visits(attended_by);

-- Immunization records (linked to medical records)
CREATE TABLE IF NOT EXISTS immunization_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    vaccine_name VARCHAR(255) NOT NULL,
    vaccine_code VARCHAR(50),
    dose_number INTEGER,
    administration_date DATE NOT NULL,
    next_dose_date DATE,
    administered_by VARCHAR(255),
    clinic_facility VARCHAR(255),
    batch_number VARCHAR(100),
    side_effects TEXT,
    verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_immunization_student ON immunization_records(student_id);
CREATE INDEX idx_immunization_date ON immunization_records(administration_date);
CREATE INDEX idx_immunization_vaccine ON immunization_records(vaccine_name);

-- =====================================================
-- AUTO-UPDATE TRIGGERS
-- =====================================================

CREATE TRIGGER update_houses_updated_at BEFORE UPDATE ON houses
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_behavior_incidents_updated_at BEFORE UPDATE ON behavior_incidents
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_discipline_actions_updated_at BEFORE UPDATE ON discipline_actions
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_exam_sessions_updated_at BEFORE UPDATE ON exam_sessions
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_exam_timetable_entries_updated_at BEFORE UPDATE ON exam_timetable_entries
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_clinic_visits_updated_at BEFORE UPDATE ON clinic_visits
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_immunization_records_updated_at BEFORE UPDATE ON immunization_records
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =====================================================
-- TABLE COMMENTS
-- =====================================================

COMMENT ON TABLE houses IS 'House system for schools (British curriculum style)';
COMMENT ON TABLE student_house_assignments IS 'Student assignments to houses';
COMMENT ON TABLE house_points IS 'House points/merits tracking';
COMMENT ON TABLE behavior_incidents IS 'Student behavior incidents and violations';
COMMENT ON TABLE discipline_actions IS 'Disciplinary actions taken for incidents';
COMMENT ON TABLE exam_sessions IS 'Exam periods and sessions';
COMMENT ON TABLE exam_timetable_entries IS 'Individual exam schedule entries';
COMMENT ON TABLE exam_seating IS 'Exam seating arrangements';
COMMENT ON TABLE invigilator_assignments IS 'Staff exam invigilation duties';
COMMENT ON TABLE clinic_visits IS 'School clinic/health center visits';
COMMENT ON TABLE immunization_records IS 'Student immunization/vaccination records';



