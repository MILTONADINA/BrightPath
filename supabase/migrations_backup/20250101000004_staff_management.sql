-- =====================================================
-- BrightPath - Staff Management Tables
-- =====================================================
-- Description: Staff/employee records and assignments
-- Version: 1.0
-- Date: 2025-01-01
-- =====================================================

-- =====================================================
-- STAFF MANAGEMENT TABLES
-- =====================================================

-- Staff table
CREATE TABLE staff (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    staff_number VARCHAR(100) NOT NULL,
    employee_type VARCHAR(50) NOT NULL CHECK (employee_type IN ('teaching', 'administrative', 'support')),
    designation VARCHAR(255) NOT NULL,
    department VARCHAR(50) CHECK (department IN ('academics', 'administration', 'finance', 'support', 'sports', 'library')),
    date_of_birth DATE NOT NULL,
    gender VARCHAR(20) NOT NULL CHECK (gender IN ('male', 'female', 'other')),
    national_id VARCHAR(100),
    phone VARCHAR(20) NOT NULL,
    phone_secondary VARCHAR(20),
    address TEXT,
    emergency_contact_name VARCHAR(255),
    emergency_contact_phone VARCHAR(20),
    emergency_contact_relationship VARCHAR(100),
    hire_date DATE NOT NULL,
    probation_end_date DATE,
    employment_status VARCHAR(50) NOT NULL DEFAULT 'probation' 
        CHECK (employment_status IN ('probation', 'permanent', 'contract', 'part_time', 'resigned', 'retired', 'terminated')),
    contract_end_date DATE,
    resignation_date DATE,
    termination_date DATE,
    termination_reason TEXT,
    qualifications JSONB,
    tsc_number VARCHAR(100), -- Kenya Teachers Service Commission
    bank_name VARCHAR(255),
    bank_account_number VARCHAR(100),
    bank_branch VARCHAR(255),
    tax_pin VARCHAR(100),
    nssf_number VARCHAR(100), -- National Social Security Fund
    nhif_number VARCHAR(100), -- National Hospital Insurance Fund
    salary DECIMAL(15, 2),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    deleted_at TIMESTAMP WITH TIME ZONE,
    UNIQUE(tenant_id, staff_number)
);

CREATE INDEX idx_staff_tenant ON staff(tenant_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_staff_org ON staff(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_staff_user ON staff(user_id);
CREATE INDEX idx_staff_status ON staff(tenant_id, employment_status);
CREATE INDEX idx_staff_type ON staff(organization_id, employee_type);

-- Staff-Class assignments
CREATE TABLE staff_class_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    staff_id UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    class_id UUID NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    subject_id UUID REFERENCES subjects(id) ON DELETE CASCADE,
    role VARCHAR(50) NOT NULL CHECK (role IN ('class_teacher', 'subject_teacher', 'assistant')),
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_staff_assignments_staff ON staff_class_assignments(staff_id);
CREATE INDEX idx_staff_assignments_class ON staff_class_assignments(class_id);
CREATE INDEX idx_staff_assignments_active ON staff_class_assignments(staff_id, is_active) WHERE is_active = TRUE;

-- Now add foreign key constraint to classes table for class_teacher_id
ALTER TABLE classes 
ADD CONSTRAINT fk_classes_class_teacher 
FOREIGN KEY (class_teacher_id) REFERENCES staff(id) ON DELETE SET NULL;

-- And to class_subjects table for teacher_id
ALTER TABLE class_subjects 
ADD CONSTRAINT fk_class_subjects_teacher 
FOREIGN KEY (teacher_id) REFERENCES staff(id) ON DELETE SET NULL;

-- Auto-update triggers
CREATE TRIGGER update_staff_updated_at BEFORE UPDATE ON staff
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_staff_class_assignments_updated_at BEFORE UPDATE ON staff_class_assignments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Table comments
COMMENT ON TABLE staff IS 'School staff members (teachers, administrators, support staff)';
COMMENT ON TABLE staff_class_assignments IS 'Staff assignments to classes and subjects';



