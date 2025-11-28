-- BrightPath / SchoolHub Africa - Library, Transport & Hostel Migration
-- This migration creates tables for library management, transport, and hostel/dormitory features
-- Created: 2025-01-20

-- ============================================================================
-- LIBRARY MANAGEMENT
-- ============================================================================

-- Library books table (already referenced in types.ts)
CREATE TABLE IF NOT EXISTS library_books (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    author TEXT NOT NULL,
    isbn TEXT,
    category TEXT NOT NULL,
    publisher TEXT,
    publication_year INTEGER,
    description TEXT,
    total_copies INTEGER NOT NULL DEFAULT 1,
    available_copies INTEGER NOT NULL DEFAULT 1,
    location TEXT,
    cover_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CHECK (available_copies >= 0),
    CHECK (available_copies <= total_copies)
);

-- Library checkouts table
CREATE TABLE IF NOT EXISTS library_checkouts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    book_id UUID NOT NULL REFERENCES library_books(id) ON DELETE CASCADE,
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID REFERENCES students(id) ON DELETE CASCADE,
    staff_id UUID REFERENCES staff(id) ON DELETE CASCADE,
    checkout_date DATE NOT NULL DEFAULT CURRENT_DATE,
    due_date DATE NOT NULL,
    return_date DATE,
    status TEXT DEFAULT 'checked_out', -- 'checked_out', 'returned', 'overdue', 'lost'
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Library transactions table
CREATE TABLE IF NOT EXISTS library_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    book_id UUID NOT NULL REFERENCES library_books(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    issue_date DATE NOT NULL,
    due_date DATE NOT NULL,
    return_date DATE,
    fine_amount NUMERIC(10,2) DEFAULT 0,
    status TEXT DEFAULT 'issued', -- 'issued', 'returned', 'overdue', 'lost'
    issued_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    returned_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- TRANSPORT MANAGEMENT
-- ============================================================================

-- Transport routes table
CREATE TABLE IF NOT EXISTS transport_routes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    start_location TEXT NOT NULL,
    end_location TEXT NOT NULL,
    distance_km NUMERIC(8,2),
    estimated_duration_minutes INTEGER,
    route_coordinates JSONB, -- For mapping
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Student transport assignments table
CREATE TABLE IF NOT EXISTS student_transport (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    route_id UUID NOT NULL REFERENCES transport_routes(id) ON DELETE CASCADE,
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    pickup_location TEXT,
    dropoff_location TEXT,
    pickup_time TIME,
    dropoff_time TIME,
    fee_amount NUMERIC(10,2),
    status TEXT DEFAULT 'active',
    start_date DATE NOT NULL,
    end_date DATE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- HOSTEL/DORMITORY MANAGEMENT
-- ============================================================================

-- Hostel blocks table
CREATE TABLE IF NOT EXISTS hostel_blocks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    gender TEXT, -- 'male', 'female', 'mixed'
    capacity INTEGER,
    current_occupancy INTEGER DEFAULT 0,
    warden_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CHECK (current_occupancy >= 0),
    CHECK (current_occupancy <= capacity)
);

-- Hostel rooms table
CREATE TABLE IF NOT EXISTS hostel_rooms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    block_id UUID NOT NULL REFERENCES hostel_blocks(id) ON DELETE CASCADE,
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    room_number TEXT NOT NULL,
    capacity INTEGER NOT NULL,
    current_occupancy INTEGER DEFAULT 0,
    room_type TEXT, -- 'single', 'double', 'dormitory'
    amenities JSONB,
    is_available BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(block_id, room_number),
    CHECK (current_occupancy >= 0),
    CHECK (current_occupancy <= capacity)
);

-- Student hostel assignments table
CREATE TABLE IF NOT EXISTS student_hostel (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    room_id UUID NOT NULL REFERENCES hostel_rooms(id) ON DELETE CASCADE,
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    bed_number TEXT,
    check_in_date DATE NOT NULL,
    check_out_date DATE,
    status TEXT DEFAULT 'active', -- 'active', 'checked_out', 'suspended'
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- CLUBS & EXTRACURRICULAR
-- ============================================================================

-- Clubs table (already referenced in types.ts)
CREATE TABLE IF NOT EXISTS clubs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    code TEXT NOT NULL,
    category TEXT,
    description TEXT,
    patron_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
    max_members INTEGER,
    current_members INTEGER DEFAULT 0,
    meeting_schedule TEXT,
    status TEXT DEFAULT 'active',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tenant_id, code),
    CHECK (current_members >= 0)
);

-- Student clubs table (membership)
CREATE TABLE IF NOT EXISTS student_clubs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    role TEXT DEFAULT 'member', -- 'member', 'leader', 'treasurer', etc.
    joined_date DATE NOT NULL DEFAULT CURRENT_DATE,
    left_date DATE,
    status TEXT DEFAULT 'active',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(student_id, club_id)
);

-- ============================================================================
-- SCHOLARSHIPS
-- ============================================================================

-- Scholarships table
CREATE TABLE IF NOT EXISTS scholarships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    amount NUMERIC(10,2),
    coverage_type TEXT, -- 'full', 'partial', 'percentage'
    coverage_value NUMERIC(5,2), -- Percentage or fixed amount
    eligibility_criteria JSONB,
    start_date DATE,
    end_date DATE,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Student scholarships table
CREATE TABLE IF NOT EXISTS student_scholarships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    scholarship_id UUID NOT NULL REFERENCES scholarships(id) ON DELETE CASCADE,
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    awarded_date DATE NOT NULL,
    amount NUMERIC(10,2),
    status TEXT DEFAULT 'active', -- 'active', 'revoked', 'expired'
    revoked_date DATE,
    revoked_reason TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- INDEXES
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_library_books_tenant_id ON library_books(tenant_id);
CREATE INDEX IF NOT EXISTS idx_library_books_school_id ON library_books(school_id);
CREATE INDEX IF NOT EXISTS idx_library_checkouts_book_id ON library_checkouts(book_id);
CREATE INDEX IF NOT EXISTS idx_library_checkouts_student_id ON library_checkouts(student_id);
CREATE INDEX IF NOT EXISTS idx_library_checkouts_status ON library_checkouts(status);
CREATE INDEX IF NOT EXISTS idx_library_transactions_student_id ON library_transactions(student_id);
CREATE INDEX IF NOT EXISTS idx_library_transactions_status ON library_transactions(status);
CREATE INDEX IF NOT EXISTS idx_transport_routes_tenant_id ON transport_routes(tenant_id);
CREATE INDEX IF NOT EXISTS idx_student_transport_student_id ON student_transport(student_id);
CREATE INDEX IF NOT EXISTS idx_hostel_blocks_tenant_id ON hostel_blocks(tenant_id);
CREATE INDEX IF NOT EXISTS idx_hostel_rooms_block_id ON hostel_rooms(block_id);
CREATE INDEX IF NOT EXISTS idx_student_hostel_student_id ON student_hostel(student_id);
CREATE INDEX IF NOT EXISTS idx_student_hostel_room_id ON student_hostel(room_id);
CREATE INDEX IF NOT EXISTS idx_clubs_tenant_id ON clubs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_student_clubs_student_id ON student_clubs(student_id);
CREATE INDEX IF NOT EXISTS idx_scholarships_tenant_id ON scholarships(tenant_id);
CREATE INDEX IF NOT EXISTS idx_student_scholarships_student_id ON student_scholarships(student_id);

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

ALTER TABLE library_books ENABLE ROW LEVEL SECURITY;
ALTER TABLE library_checkouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE library_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE transport_routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_transport ENABLE ROW LEVEL SECURITY;
ALTER TABLE hostel_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE hostel_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_hostel ENABLE ROW LEVEL SECURITY;
ALTER TABLE clubs ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_clubs ENABLE ROW LEVEL SECURITY;
ALTER TABLE scholarships ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_scholarships ENABLE ROW LEVEL SECURITY;

-- Basic tenant isolation policies
CREATE POLICY "Users can view library books in tenant" ON library_books
    FOR SELECT USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can view transport routes in tenant" ON transport_routes
    FOR SELECT USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can view hostels in tenant" ON hostel_blocks
    FOR SELECT USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

-- ============================================================================
-- TRIGGERS
-- ============================================================================

-- Update available copies when book is checked out/returned
CREATE OR REPLACE FUNCTION update_library_book_copies()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' AND NEW.status = 'checked_out' THEN
        UPDATE library_books
        SET available_copies = available_copies - 1
        WHERE id = NEW.book_id;
    ELSIF TG_OP = 'UPDATE' AND OLD.status = 'checked_out' AND NEW.status = 'returned' THEN
        UPDATE library_books
        SET available_copies = available_copies + 1
        WHERE id = NEW.book_id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_library_copies_on_checkout
    AFTER INSERT OR UPDATE ON library_checkouts
    FOR EACH ROW
    EXECUTE FUNCTION update_library_book_copies();

-- Update hostel occupancy
CREATE OR REPLACE FUNCTION update_hostel_occupancy()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' AND NEW.status = 'active' THEN
        UPDATE hostel_rooms
        SET current_occupancy = current_occupancy + 1
        WHERE id = NEW.room_id;

        UPDATE hostel_blocks
        SET current_occupancy = (
            SELECT COUNT(*) FROM student_hostel
            JOIN hostel_rooms ON hostel_rooms.id = student_hostel.room_id
            WHERE hostel_rooms.block_id = (SELECT block_id FROM hostel_rooms WHERE id = NEW.room_id)
            AND student_hostel.status = 'active'
        )
        WHERE id = (SELECT block_id FROM hostel_rooms WHERE id = NEW.room_id);
    ELSIF TG_OP = 'UPDATE' AND OLD.status = 'active' AND NEW.status != 'active' THEN
        UPDATE hostel_rooms
        SET current_occupancy = current_occupancy - 1
        WHERE id = NEW.room_id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_hostel_occupancy_trigger
    AFTER INSERT OR UPDATE ON student_hostel
    FOR EACH ROW
    EXECUTE FUNCTION update_hostel_occupancy();

CREATE TRIGGER update_library_books_updated_at BEFORE UPDATE ON library_books
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_library_transactions_updated_at BEFORE UPDATE ON library_transactions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DO $$ BEGIN
    RAISE NOTICE '✓ Library, Transport & Hostel migration applied successfully';
END $$;

