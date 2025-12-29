-- =====================================================
-- Migration #40: Boarding/Hostel Management
-- =====================================================
-- Description: Dormitory and boarding student management system
-- Tables: dormitories, dormitory_rooms, bed_allocations, exeat_requests
-- Version: 1.0
-- Date: 2025-01-17
-- =====================================================

-- Dormitories table
CREATE TABLE dormitories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    code VARCHAR(50),
    description TEXT,
    gender_restriction VARCHAR(20) CHECK (gender_restriction IN ('male', 'female', 'mixed', 'none')),
    capacity INTEGER NOT NULL CHECK (capacity > 0),
    current_occupancy INTEGER DEFAULT 0 CHECK (current_occupancy >= 0 AND current_occupancy <= capacity),
    warden_id UUID REFERENCES staff(id) ON DELETE SET NULL,
    assistant_warden_id UUID REFERENCES staff(id) ON DELETE SET NULL,
    building_number VARCHAR(50),
    floor_count INTEGER,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(tenant_id, organization_id, name)
);

CREATE INDEX idx_dormitories_tenant ON dormitories(tenant_id);
CREATE INDEX idx_dormitories_org ON dormitories(organization_id);
CREATE INDEX idx_dormitories_warden ON dormitories(warden_id);

COMMENT ON TABLE dormitories IS 'Hostel/dormitory building definitions';

-- Dormitory Rooms table
CREATE TABLE dormitory_rooms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dormitory_id UUID NOT NULL REFERENCES dormitories(id) ON DELETE CASCADE,
    room_number VARCHAR(50) NOT NULL,
    room_type VARCHAR(50) CHECK (room_type IN ('standard', 'suite', 'single', 'double', 'quad', 'hall')),
    floor_number INTEGER,
    capacity INTEGER NOT NULL CHECK (capacity > 0),
    current_occupancy INTEGER DEFAULT 0 CHECK (current_occupancy >= 0 AND current_occupancy <= capacity),
    has_bathroom BOOLEAN DEFAULT FALSE,
    is_accessible BOOLEAN DEFAULT FALSE,
    condition VARCHAR(50) DEFAULT 'good' CHECK (condition IN ('excellent', 'good', 'fair', 'poor', 'maintenance_required')),
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(dormitory_id, room_number)
);

CREATE INDEX idx_dormitory_rooms_dorm ON dormitory_rooms(dormitory_id);
CREATE INDEX idx_dormitory_rooms_occupancy ON dormitory_rooms(dormitory_id) WHERE current_occupancy < capacity;

COMMENT ON TABLE dormitory_rooms IS 'Specific rooms within dormitories';

-- Bed Allocations table
CREATE TABLE bed_allocations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    dormitory_id UUID NOT NULL REFERENCES dormitories(id) ON DELETE CASCADE,
    dormitory_room_id UUID NOT NULL REFERENCES dormitory_rooms(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    academic_year_id UUID NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    bed_number VARCHAR(50),
    allocation_date DATE NOT NULL DEFAULT CURRENT_DATE,
    deallocation_date DATE,
    status VARCHAR(50) DEFAULT 'occupied' CHECK (status IN ('occupied', 'reserved', 'vacant', 'maintenance')),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(student_id, academic_year_id),
    UNIQUE(dormitory_room_id, bed_number, academic_year_id)
);

CREATE INDEX idx_bed_allocations_tenant ON bed_allocations(tenant_id);
CREATE INDEX idx_bed_allocations_dorm ON bed_allocations(dormitory_id);
CREATE INDEX idx_bed_allocations_room ON bed_allocations(dormitory_room_id);
CREATE INDEX idx_bed_allocations_student ON bed_allocations(student_id);
CREATE INDEX idx_bed_allocations_year ON bed_allocations(academic_year_id);
CREATE INDEX idx_bed_allocations_status ON bed_allocations(status);

COMMENT ON TABLE bed_allocations IS 'Student-to-bed assignments per academic year';

-- Exeat Requests table (leave management)
CREATE TABLE exeat_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    requested_by UUID NOT NULL REFERENCES users(id),
    leave_start TIMESTAMP WITH TIME ZONE NOT NULL,
    leave_end TIMESTAMP WITH TIME ZONE NOT NULL,
    reason TEXT NOT NULL,
    destination VARCHAR(255),
    guardian_contact VARCHAR(255),
    pickup_person_name VARCHAR(255),
    pickup_person_relationship VARCHAR(100),
    pickup_person_phone VARCHAR(20),
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'signed_out', 'returned', 'overdue', 'canceled')),
    approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    approved_at TIMESTAMP WITH TIME ZONE,
    rejection_reason TEXT,
    sign_out_time TIMESTAMP WITH TIME ZONE,
    sign_out_by UUID REFERENCES users(id) ON DELETE SET NULL,
    sign_in_time TIMESTAMP WITH TIME ZONE,
    sign_in_by UUID REFERENCES users(id) ON DELETE SET NULL,
    is_late_return BOOLEAN DEFAULT FALSE,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    CHECK (leave_end > leave_start)
);

CREATE INDEX idx_exeat_requests_tenant ON exeat_requests(tenant_id);
CREATE INDEX idx_exeat_requests_student ON exeat_requests(student_id);
CREATE INDEX idx_exeat_requests_status ON exeat_requests(tenant_id, status);
CREATE INDEX idx_exeat_requests_dates ON exeat_requests(leave_start, leave_end);
CREATE INDEX idx_exeat_requests_overdue ON exeat_requests(tenant_id) WHERE status = 'overdue';

COMMENT ON TABLE exeat_requests IS 'Weekend and holiday leave requests for boarding students';

-- Auto-update triggers
CREATE TRIGGER update_dormitories_updated_at BEFORE UPDATE ON dormitories
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_dormitory_rooms_updated_at BEFORE UPDATE ON dormitory_rooms
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_bed_allocations_updated_at BEFORE UPDATE ON bed_allocations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_exeat_requests_updated_at BEFORE UPDATE ON exeat_requests
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


