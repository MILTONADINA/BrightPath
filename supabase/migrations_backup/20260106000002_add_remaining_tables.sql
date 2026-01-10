-- Migration: Create Remaining Missing Tables (Part 2)
-- Created: 2026-01-05
-- Purpose: Add remaining 14 tables referenced in codebase

-- ============================================================================
-- UNIVERSITY/ACADEMIC STRUCTURE
-- ============================================================================

-- Academic Departments (for universities/tertiary)
CREATE TABLE IF NOT EXISTS academic_departments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    faculty_id UUID REFERENCES faculties(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    code TEXT,
    description TEXT,
    head_of_department UUID REFERENCES staff(id),
    deputy_head UUID REFERENCES staff(id),
    email TEXT,
    phone TEXT,
    location TEXT,
    established_date DATE,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Academic Programs (degree programs, courses of study)
CREATE TABLE IF NOT EXISTS academic_programs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    department_id UUID REFERENCES academic_departments(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    code TEXT,
    description TEXT,
    degree_type TEXT,
    duration_years INTEGER,
    credit_requirements INTEGER,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- University Courses
CREATE TABLE IF NOT EXISTS university_courses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    department_id UUID REFERENCES academic_departments(id) ON DELETE SET NULL,
    program_id UUID REFERENCES academic_programs(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    code TEXT NOT NULL,
    description TEXT,
    credit_hours INTEGER DEFAULT 3,
    level TEXT,
    semester TEXT,
    prerequisites TEXT[],
    is_elective BOOLEAN DEFAULT false,
    max_enrollment INTEGER,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Course Sections (class sections for courses)
CREATE TABLE IF NOT EXISTS course_sections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    course_id UUID REFERENCES university_courses(id) ON DELETE CASCADE,
    section_number TEXT NOT NULL,
    instructor_id UUID REFERENCES staff(id),
    room_id UUID REFERENCES rooms(id),
    schedule JSONB,
    max_capacity INTEGER,
    current_enrollment INTEGER DEFAULT 0,
    academic_year_id UUID REFERENCES academic_years(id),
    term_id UUID REFERENCES terms(id),
    status TEXT DEFAULT 'open' CHECK (status IN ('open', 'closed', 'cancelled')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Thesis Submissions (for graduate programs)
CREATE TABLE IF NOT EXISTS thesis_submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    program_id UUID REFERENCES academic_programs(id),
    title TEXT NOT NULL,
    abstract TEXT,
    file_url TEXT,
    supervisor_id UUID REFERENCES staff(id),
    co_supervisor_id UUID REFERENCES staff(id),
    submission_date DATE,
    defense_date DATE,
    status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'under_review', 'revision_required', 'approved', 'rejected')),
    reviewer_comments TEXT,
    grade TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- TVET STRUCTURE
-- ============================================================================

-- Trade Departments (TVET specific)
CREATE TABLE IF NOT EXISTS trade_departments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    code TEXT,
    description TEXT,
    head_of_department UUID REFERENCES staff(id),
    location TEXT,
    equipment_count INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Industry Partners (for TVET attachments)
CREATE TABLE IF NOT EXISTS industry_partners (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    company_name TEXT NOT NULL,
    industry TEXT,
    contact_person TEXT,
    contact_email TEXT,
    contact_phone TEXT,
    address TEXT,
    city TEXT,
    country TEXT,
    partnership_start_date DATE,
    partnership_end_date DATE,
    max_trainees INTEGER,
    current_trainees INTEGER DEFAULT 0,
    rating DECIMAL(3,2),
    notes TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Instructor Unit Assignments (TVET competency unit assignments)
CREATE TABLE IF NOT EXISTS instructor_unit_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    instructor_id UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    competency_unit_id UUID NOT NULL REFERENCES competency_units(id) ON DELETE CASCADE,
    is_primary BOOLEAN DEFAULT true,
    assigned_date DATE DEFAULT CURRENT_DATE,
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(instructor_id, competency_unit_id)
);

-- Attachment Placements (TVET student industry placements)
CREATE TABLE IF NOT EXISTS attachment_placements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    partner_id UUID REFERENCES industry_partners(id) ON DELETE SET NULL,
    supervisor_id UUID REFERENCES staff(id),
    industry_supervisor_name TEXT,
    industry_supervisor_phone TEXT,
    industry_supervisor_email TEXT,
    start_date DATE,
    end_date DATE,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'completed', 'terminated')),
    performance_rating DECIMAL(3,2),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Workshop Equipment (TVET workshop management)
CREATE TABLE IF NOT EXISTS workshop_equipment (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    trade_department_id UUID REFERENCES trade_departments(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    description TEXT,
    serial_number TEXT,
    model TEXT,
    manufacturer TEXT,
    purchase_date DATE,
    purchase_price DECIMAL(12,2),
    current_value DECIMAL(12,2),
    location TEXT,
    status TEXT DEFAULT 'operational' CHECK (status IN ('operational', 'maintenance', 'repair', 'retired')),
    last_maintenance_date DATE,
    next_maintenance_date DATE,
    maintenance_notes TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- SECURITY & VISITOR MANAGEMENT
-- ============================================================================

-- Visitor Logs
CREATE TABLE IF NOT EXISTS visitor_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    visitor_name TEXT NOT NULL,
    visitor_phone TEXT,
    visitor_email TEXT,
    visitor_id_type TEXT,
    visitor_id_number TEXT,
    purpose TEXT,
    host_id UUID REFERENCES profiles(id),
    host_name TEXT,
    vehicle_registration TEXT,
    check_in_time TIMESTAMPTZ DEFAULT NOW(),
    check_out_time TIMESTAMPTZ,
    badge_number TEXT,
    photo_url TEXT,
    status TEXT DEFAULT 'checked_in' CHECK (status IN ('checked_in', 'checked_out', 'expired')),
    notes TEXT,
    recorded_by UUID REFERENCES profiles(id),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Gate Passes
CREATE TABLE IF NOT EXISTS gate_passes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID REFERENCES students(id) ON DELETE CASCADE,
    staff_id UUID REFERENCES staff(id) ON DELETE CASCADE,
    pass_type TEXT NOT NULL CHECK (pass_type IN ('exeat', 'day_pass', 'medical', 'emergency', 'other')),
    reason TEXT,
    destination TEXT,
    departure_time TIMESTAMPTZ,
    expected_return TIMESTAMPTZ,
    actual_return TIMESTAMPTZ,
    approved_by UUID REFERENCES profiles(id),
    approval_status TEXT DEFAULT 'pending' CHECK (approval_status IN ('pending', 'approved', 'rejected', 'cancelled')),
    approved_at TIMESTAMPTZ,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Security Incidents
CREATE TABLE IF NOT EXISTS security_incidents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    incident_type TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    location TEXT,
    incident_date TIMESTAMPTZ,
    reported_by UUID REFERENCES profiles(id),
    severity TEXT DEFAULT 'medium' CHECK (severity IN ('low', 'medium', 'high', 'critical')),
    status TEXT DEFAULT 'open' CHECK (status IN ('open', 'investigating', 'resolved', 'closed')),
    actions_taken TEXT,
    resolved_by UUID REFERENCES profiles(id),
    resolved_at TIMESTAMPTZ,
    attachments JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- SUBSCRIPTION/BILLING
-- ============================================================================

-- Plan Features
CREATE TABLE IF NOT EXISTS plan_features (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_id UUID NOT NULL REFERENCES subscription_plans(id) ON DELETE CASCADE,
    feature_key TEXT NOT NULL,
    feature_name TEXT NOT NULL,
    description TEXT,
    limit_value INTEGER,
    is_enabled BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(plan_id, feature_key)
);

-- ============================================================================
-- COURSE MATERIALS (correct table name - using underscore)
-- ============================================================================

-- Course Materials (for teachers to share with students)
CREATE TABLE IF NOT EXISTS course_materials (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
    class_id UUID REFERENCES classes(id) ON DELETE CASCADE,
    subject_id UUID REFERENCES subjects(id) ON DELETE CASCADE,
    uploaded_by UUID REFERENCES profiles(id),
    title TEXT NOT NULL,
    description TEXT,
    material_type TEXT CHECK (material_type IN ('document', 'video', 'audio', 'link', 'other')),
    file_url TEXT,
    file_size INTEGER,
    external_link TEXT,
    is_published BOOLEAN DEFAULT false,
    published_at TIMESTAMPTZ,
    order_index INTEGER,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- INDEXES
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_academic_departments_tenant ON academic_departments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_academic_programs_tenant ON academic_programs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_academic_programs_dept ON academic_programs(department_id);
CREATE INDEX IF NOT EXISTS idx_university_courses_tenant ON university_courses(tenant_id);
CREATE INDEX IF NOT EXISTS idx_course_sections_tenant ON course_sections(tenant_id);
CREATE INDEX IF NOT EXISTS idx_thesis_submissions_tenant ON thesis_submissions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_trade_departments_tenant ON trade_departments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_industry_partners_tenant ON industry_partners(tenant_id);
CREATE INDEX IF NOT EXISTS idx_instructor_unit_assignments_tenant ON instructor_unit_assignments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_instructor_unit_assignments_instructor ON instructor_unit_assignments(instructor_id);
CREATE INDEX IF NOT EXISTS idx_attachment_placements_tenant ON attachment_placements(tenant_id);
CREATE INDEX IF NOT EXISTS idx_attachment_placements_student ON attachment_placements(student_id);
CREATE INDEX IF NOT EXISTS idx_workshop_equipment_tenant ON workshop_equipment(tenant_id);
CREATE INDEX IF NOT EXISTS idx_visitor_logs_tenant ON visitor_logs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_visitor_logs_checkin ON visitor_logs(check_in_time);
CREATE INDEX IF NOT EXISTS idx_gate_passes_tenant ON gate_passes(tenant_id);
CREATE INDEX IF NOT EXISTS idx_security_incidents_tenant ON security_incidents(tenant_id);
CREATE INDEX IF NOT EXISTS idx_plan_features_plan ON plan_features(plan_id);
CREATE INDEX IF NOT EXISTS idx_course_materials_tenant ON course_materials(tenant_id);
CREATE INDEX IF NOT EXISTS idx_course_materials_course ON course_materials(course_id);

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

ALTER TABLE academic_departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE academic_programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE university_courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE course_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE thesis_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE trade_departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE industry_partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE instructor_unit_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE attachment_placements ENABLE ROW LEVEL SECURITY;
ALTER TABLE workshop_equipment ENABLE ROW LEVEL SECURITY;
ALTER TABLE visitor_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE gate_passes ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE plan_features ENABLE ROW LEVEL SECURITY;
ALTER TABLE course_materials ENABLE ROW LEVEL SECURITY;

-- Tenant isolation policies
DO $$
DECLARE
    table_name TEXT;
    policy_name TEXT;
BEGIN
    FOR table_name IN 
        SELECT unnest(ARRAY[
            'academic_departments', 'academic_programs', 'university_courses', 'course_sections',
            'thesis_submissions', 'trade_departments', 'industry_partners', 'instructor_unit_assignments',
            'attachment_placements', 'workshop_equipment', 'visitor_logs', 'gate_passes',
            'security_incidents', 'course_materials'
        ])
    LOOP
        policy_name := table_name || '_tenant_isolation';
        
        EXECUTE format('DROP POLICY IF EXISTS %I ON %I', policy_name, table_name);
        
        EXECUTE format(
            'CREATE POLICY %I ON %I FOR ALL USING (
                tenant_id IN (
                    SELECT tenant_id FROM profiles WHERE id = auth.uid()
                )
            )',
            policy_name, table_name
        );
    END LOOP;
END $$;

-- Plan features policy (based on subscription plan access)
CREATE POLICY plan_features_access ON plan_features
    FOR SELECT USING (
        plan_id IN (
            SELECT plan_id FROM tenant_subscription 
            WHERE tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid())
        )
    );
