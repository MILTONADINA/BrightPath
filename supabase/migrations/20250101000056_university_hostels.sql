-- =====================================================
-- Migration #56: University Hostel Management
-- =====================================================
-- Description: University-specific hostel system (different from K-12 boarding)
-- Tables: university_hostels, hostel_rooms, hostel_allocations, mess_bills
-- Version: 1.0
-- Date: 2025-01-17
-- =====================================================

-- University Hostels table
CREATE TABLE university_hostels (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    hostel_name VARCHAR(255) NOT NULL,
    hostel_code VARCHAR(50) NOT NULL,
    hostel_type VARCHAR(50) CHECK (hostel_type IN ('male', 'female', 'mixed', 'graduate', 'undergraduate', 'postgraduate')),
    total_rooms INTEGER NOT NULL CHECK (total_rooms > 0),
    total_capacity INTEGER NOT NULL CHECK (total_capacity > 0),
    current_occupancy INTEGER DEFAULT 0 CHECK (current_occupancy >= 0),
    warden_id UUID REFERENCES staff(id) ON DELETE SET NULL,
    location VARCHAR(255),
    facilities JSONB,
    mess_attached BOOLEAN DEFAULT FALSE,
    fee_per_semester DECIMAL(10, 2),
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(tenant_id, organization_id, hostel_code)
);

CREATE INDEX idx_university_hostels_tenant ON university_hostels(tenant_id);
CREATE INDEX idx_university_hostels_org ON university_hostels(organization_id);
CREATE INDEX idx_university_hostels_warden ON university_hostels(warden_id);

COMMENT ON TABLE university_hostels IS 'Halls of residence for university students (distinct from K-12 boarding)';

-- Hostel Rooms table
CREATE TABLE hostel_rooms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    hostel_id UUID NOT NULL REFERENCES university_hostels(id) ON DELETE CASCADE,
    room_number VARCHAR(50) NOT NULL,
    floor INTEGER,
    block VARCHAR(100),
    room_type VARCHAR(50) CHECK (room_type IN ('single', 'double', 'triple', 'quad', 'suite')),
    capacity INTEGER NOT NULL CHECK (capacity > 0),
    current_occupants INTEGER DEFAULT 0 CHECK (current_occupants >= 0 AND current_occupants <= capacity),
    is_available BOOLEAN DEFAULT TRUE,
    amenities JSONB,
    condition VARCHAR(50) DEFAULT 'good' CHECK (condition IN ('excellent', 'good', 'fair', 'needs_repair')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(hostel_id, room_number)
);

CREATE INDEX idx_hostel_rooms_hostel ON hostel_rooms(hostel_id);
CREATE INDEX idx_hostel_rooms_available ON hostel_rooms(hostel_id) WHERE is_available = TRUE;

COMMENT ON TABLE hostel_rooms IS 'Individual rooms within university hostels';

-- Hostel Allocations table  
CREATE TABLE hostel_allocations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    hostel_room_id UUID NOT NULL REFERENCES hostel_rooms(id) ON DELETE CASCADE,
    student_program_enrollment_id UUID NOT NULL REFERENCES student_program_enrollments(id) ON DELETE CASCADE,
    semester_id UUID REFERENCES semesters(id) ON DELETE SET NULL,
    bed_number VARCHAR(50),
    check_in_date DATE,
    check_out_date DATE,
    status VARCHAR(50) DEFAULT 'allocated' CHECK (status IN ('allocated', 'checked_in', 'checked_out', 'transferred', 'vacated')),
    payment_status VARCHAR(50) DEFAULT 'pending' CHECK (payment_status IN ('pending', 'partial', 'paid', 'waived')),
    amount_due DECIMAL(10, 2),
    amount_paid DECIMAL(10, 2) DEFAULT 0,
    special_requirements TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(hostel_room_id, bed_number, semester_id)
);

CREATE INDEX idx_hostel_allocations_tenant ON hostel_allocations(tenant_id);
CREATE INDEX idx_hostel_allocations_room ON hostel_allocations(hostel_room_id);
CREATE INDEX idx_hostel_allocations_student ON hostel_allocations(student_program_enrollment_id);
CREATE INDEX idx_hostel_allocations_semester ON hostel_allocations(semester_id);
CREATE INDEX idx_hostel_allocations_status ON hostel_allocations(status);

COMMENT ON TABLE hostel_allocations IS 'Student allocation to university hostel rooms (semester-based)';

-- Mess Bills table
CREATE TABLE mess_bills (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    hostel_allocation_id UUID NOT NULL REFERENCES hostel_allocations(id) ON DELETE CASCADE,
    billing_period_start DATE NOT NULL,
    billing_period_end DATE NOT NULL,
    meal_plan_type VARCHAR(50) CHECK (meal_plan_type IN ('full_board', 'half_board', 'breakfast_only', 'pay_per_meal')),
    total_amount DECIMAL(10, 2) NOT NULL CHECK (total_amount >= 0),
    amount_paid DECIMAL(10, 2) DEFAULT 0 CHECK (amount_paid >= 0),
    payment_status VARCHAR(50) DEFAULT 'pending' CHECK (payment_status IN ('pending', 'partial', 'paid', 'overdue', 'waived')),
    meals_consumed INTEGER DEFAULT 0,
    due_date DATE,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    CHECK (billing_period_end >= billing_period_start)
);

CREATE INDEX idx_mess_bills_tenant ON mess_bills(tenant_id);
CREATE INDEX idx_mess_bills_allocation ON mess_bills(hostel_allocation_id);
CREATE INDEX idx_mess_bills_payment_status ON mess_bills(payment_status);
CREATE INDEX idx_mess_bills_period ON mess_bills(billing_period_start, billing_period_end);

COMMENT ON TABLE mess_bills IS 'Cafeteria/dining hall charges for university hostel students';

-- Auto-update triggers
CREATE TRIGGER update_university_hostels_updated_at BEFORE UPDATE ON university_hostels
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_hostel_rooms_updated_at BEFORE UPDATE ON hostel_rooms
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_hostel_allocations_updated_at BEFORE UPDATE ON hostel_allocations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_mess_bills_updated_at BEFORE UPDATE ON mess_bills
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


