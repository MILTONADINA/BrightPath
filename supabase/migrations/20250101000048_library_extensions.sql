-- =====================================================
-- Migration #48: Library Extensions
-- =====================================================
-- Description: Library fines and reservations
-- Tables: library_fines, library_reservations
-- Version: 1.0
-- Date: 2025-01-17
-- =====================================================

-- Library Fines table
CREATE TABLE library_fines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    borrowing_id UUID NOT NULL REFERENCES library_borrowings(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    fine_type VARCHAR(50) NOT NULL CHECK (fine_type IN ('overdue', 'damage', 'lost')),
    amount DECIMAL(10, 2) NOT NULL CHECK (amount >= 0),
    days_overdue INTEGER,
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'waived', 'written_off')),
    paid_date DATE,
    waived_by UUID REFERENCES users(id),
    waived_reason TEXT,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_library_fines_tenant ON library_fines(tenant_id);
CREATE INDEX idx_library_fines_borrowing ON library_fines(borrowing_id);
CREATE INDEX idx_library_fines_student ON library_fines(student_id);
CREATE INDEX idx_library_fines_status ON library_fines(tenant_id, status);
CREATE INDEX idx_library_fines_unpaid ON library_fines(tenant_id) WHERE status = 'pending';

COMMENT ON TABLE library_fines IS 'Library fines for overdue, damaged, or lost books';

-- Library Reservations table
CREATE TABLE library_reservations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    book_id UUID NOT NULL REFERENCES library_books(id) ON DELETE CASCADE,
    student_id UUID REFERENCES students(id) ON DELETE CASCADE,
    staff_id UUID REFERENCES staff(id) ON DELETE CASCADE,
    reservation_date TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    expiry_date TIMESTAMP WITH TIME ZONE NOT NULL,
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'fulfilled', 'expired', 'canceled')),
    fulfilled_date TIMESTAMP WITH TIME ZONE,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    CHECK (
        (student_id IS NOT NULL AND staff_id IS NULL) OR
        (student_id IS NULL AND staff_id IS NOT NULL)
    )
);

CREATE INDEX idx_library_reservations_tenant ON library_reservations(tenant_id);
CREATE INDEX idx_library_reservations_book ON library_reservations(book_id);
CREATE INDEX idx_library_reservations_student ON library_reservations(student_id);
CREATE INDEX idx_library_reservations_staff ON library_reservations(staff_id);
CREATE INDEX idx_library_reservations_status ON library_reservations(status);
CREATE INDEX idx_library_reservations_active ON library_reservations(tenant_id) WHERE status = 'active';

COMMENT ON TABLE library_reservations IS 'Book reservation system for students and staff';

-- Auto-update triggers
CREATE TRIGGER update_library_fines_updated_at BEFORE UPDATE ON library_fines
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_library_reservations_updated_at BEFORE UPDATE ON library_reservations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


