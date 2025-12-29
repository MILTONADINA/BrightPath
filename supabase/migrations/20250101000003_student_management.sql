-- =====================================================
-- BrightPath - Student Management Tables
-- =====================================================
-- Description: Students, guardians, enrollments, and medical records
-- Version: 1.0
-- Date: 2025-01-01
-- =====================================================

-- =====================================================
-- STUDENT MANAGEMENT TABLES
-- =====================================================

-- Students table
CREATE TABLE students (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    admission_number VARCHAR(100) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    middle_name VARCHAR(100),
    last_name VARCHAR(100) NOT NULL,
    preferred_name VARCHAR(100),
    date_of_birth DATE NOT NULL,
    gender VARCHAR(20) NOT NULL CHECK (gender IN ('male', 'female', 'other')),
    nationality VARCHAR(2) CHECK (nationality ~ '^[A-Z]{2}$'),
    national_id VARCHAR(100),
    photo_url TEXT,
    current_status VARCHAR(50) NOT NULL DEFAULT 'active' 
        CHECK (current_status IN ('active', 'graduated', 'withdrawn', 'transferred', 'suspended')),
    enrollment_date DATE NOT NULL,
    graduation_date DATE,
    withdrawal_date DATE,
    withdrawal_reason TEXT,
    special_needs TEXT,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    deleted_at TIMESTAMP WITH TIME ZONE,
    UNIQUE(tenant_id, admission_number)
);

CREATE INDEX idx_students_tenant ON students(tenant_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_students_org ON students(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_students_status ON students(tenant_id, current_status);
CREATE INDEX idx_students_search ON students(first_name, last_name, admission_number);

-- Student Enrollments table (per academic year)
CREATE TABLE student_enrollments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    academic_year_id UUID NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    term_id UUID REFERENCES terms(id),
    grade_level_id UUID NOT NULL REFERENCES grade_levels(id) ON DELETE RESTRICT,
    class_id UUID NOT NULL REFERENCES classes(id) ON DELETE RESTRICT,
    status VARCHAR(50) NOT NULL DEFAULT 'enrolled' 
        CHECK (status IN ('enrolled', 'promoted', 'repeated', 'transferred', 'withdrawn', 'graduated')),
    enrollment_date DATE NOT NULL,
    completion_date DATE,
    promoted_to UUID REFERENCES student_enrollments(id),
    transfer_details JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(student_id, academic_year_id, term_id)
);

CREATE INDEX idx_student_enrollments_student ON student_enrollments(student_id);
CREATE INDEX idx_student_enrollments_academic_year ON student_enrollments(academic_year_id);
CREATE INDEX idx_student_enrollments_class ON student_enrollments(class_id);
CREATE INDEX idx_student_enrollments_status ON student_enrollments(tenant_id, status);

-- Guardians table (parents/guardians)
CREATE TABLE guardians (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    title VARCHAR(20) CHECK (title IN ('Mr', 'Mrs', 'Ms', 'Dr', 'Prof', 'Rev')),
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    phone_primary VARCHAR(20) NOT NULL,
    phone_secondary VARCHAR(20),
    email VARCHAR(255),
    address TEXT,
    city VARCHAR(100),
    postal_code VARCHAR(20),
    occupation VARCHAR(255),
    employer VARCHAR(255),
    work_phone VARCHAR(20),
    national_id VARCHAR(100),
    photo_url TEXT,
    preferred_language VARCHAR(10) DEFAULT 'en' NOT NULL,
    preferred_contact_method VARCHAR(50) DEFAULT 'sms' 
        CHECK (preferred_contact_method IN ('sms', 'email', 'phone_call', 'whatsapp', 'in_app')),
    sms_opt_in BOOLEAN DEFAULT TRUE NOT NULL,
    email_opt_in BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_guardians_tenant ON guardians(tenant_id);
CREATE INDEX idx_guardians_user ON guardians(user_id);
CREATE INDEX idx_guardians_phone ON guardians(tenant_id, phone_primary);
CREATE INDEX idx_guardians_email ON guardians(email);

-- Student-Guardian relationship junction table
CREATE TABLE student_guardians (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    guardian_id UUID NOT NULL REFERENCES guardians(id) ON DELETE CASCADE,
    relationship VARCHAR(50) NOT NULL 
        CHECK (relationship IN ('mother', 'father', 'guardian', 'grandmother', 'grandfather', 'aunt', 'uncle', 'sibling', 'other')),
    is_primary_contact BOOLEAN DEFAULT FALSE NOT NULL,
    is_emergency_contact BOOLEAN DEFAULT TRUE NOT NULL,
    can_pickup BOOLEAN DEFAULT TRUE NOT NULL,
    custody_rights VARCHAR(50) CHECK (custody_rights IN ('full', 'partial', 'none')),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(student_id, guardian_id)
);

CREATE INDEX idx_student_guardians_student ON student_guardians(student_id);
CREATE INDEX idx_student_guardians_guardian ON student_guardians(guardian_id);
CREATE INDEX idx_student_guardians_primary ON student_guardians(student_id, is_primary_contact) 
    WHERE is_primary_contact = TRUE;

-- Student Medical Records table
CREATE TABLE student_medical_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID UNIQUE NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    blood_group VARCHAR(5) CHECK (blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
    genotype VARCHAR(5) CHECK (genotype IN ('AA', 'AS', 'AC', 'SS', 'SC')),
    known_allergies TEXT,
    current_medications TEXT,
    medical_conditions TEXT,
    disabilities TEXT,
    immunization_status JSONB,
    insurance_provider VARCHAR(255),
    insurance_policy_number VARCHAR(100),
    emergency_medical_contact VARCHAR(255),
    special_dietary_requirements TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_medical_records_tenant ON student_medical_records(tenant_id);
CREATE INDEX idx_medical_records_student ON student_medical_records(student_id);

-- Auto-update triggers
CREATE TRIGGER update_students_updated_at BEFORE UPDATE ON students
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_student_enrollments_updated_at BEFORE UPDATE ON student_enrollments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_guardians_updated_at BEFORE UPDATE ON guardians
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_student_guardians_updated_at BEFORE UPDATE ON student_guardians
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_student_medical_records_updated_at BEFORE UPDATE ON student_medical_records
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Table comments
COMMENT ON TABLE students IS 'Core student information';
COMMENT ON TABLE student_enrollments IS 'Student enrollment per academic year and class';
COMMENT ON TABLE guardians IS 'Parent and guardian information';
COMMENT ON TABLE student_guardians IS 'Student-guardian relationships';
COMMENT ON TABLE student_medical_records IS 'Student health and medical information';



