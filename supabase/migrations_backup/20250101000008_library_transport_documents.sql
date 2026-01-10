-- =====================================================
-- BrightPath - Library & Transport Management Tables
-- =====================================================
-- Description: Library inventory, borrowing, transport routes
-- Version: 1.0
-- Date: 2025-01-01
-- =====================================================

-- =====================================================
-- LIBRARY MANAGEMENT TABLES
-- =====================================================

-- Library Books table
CREATE TABLE library_books (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    title VARCHAR(500) NOT NULL,
    author VARCHAR(255),
    isbn VARCHAR(20),
    publisher VARCHAR(255),
    publication_year INTEGER CHECK (publication_year >= 1000 AND publication_year <= EXTRACT(YEAR FROM NOW())),
    edition VARCHAR(100),
    category VARCHAR(50) NOT NULL 
        CHECK (category IN ('textbook', 'fiction', 'non_fiction', 'reference', 'periodical', 'multimedia')),
    subject VARCHAR(255),
    language VARCHAR(10) DEFAULT 'en' NOT NULL,
    total_copies INTEGER DEFAULT 1 NOT NULL CHECK (total_copies >= 0),
    available_copies INTEGER DEFAULT 1 NOT NULL CHECK (available_copies >= 0),
    shelf_location VARCHAR(100),
    condition VARCHAR(50) DEFAULT 'good' 
        CHECK (condition IN ('excellent', 'good', 'fair', 'poor', 'damaged')),
    purchase_date DATE,
    purchase_price DECIMAL(10, 2),
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    cover_image_url TEXT,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_library_books_tenant ON library_books(tenant_id);
CREATE INDEX idx_library_books_org ON library_books(organization_id);
CREATE INDEX idx_library_books_isbn ON library_books(isbn) WHERE isbn IS NOT NULL;
CREATE INDEX idx_library_books_category ON library_books(tenant_id, category, is_active);

-- Library Borrowings table
CREATE TABLE library_borrowings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    book_id UUID NOT NULL REFERENCES library_books(id) ON DELETE CASCADE,
    borrower_type VARCHAR(50) NOT NULL CHECK (borrower_type IN ('student', 'staff')),
    borrower_id UUID NOT NULL,
    borrowed_date DATE NOT NULL,
    due_date DATE NOT NULL,
    returned_date DATE,
    status VARCHAR(50) NOT NULL DEFAULT 'borrowed' 
        CHECK (status IN ('borrowed', 'returned', 'overdue', 'lost')),
    condition_at_return VARCHAR(50) CHECK (condition_at_return IN ('excellent', 'good', 'fair', 'poor', 'damaged')),
    fine_amount DECIMAL(10, 2) DEFAULT 0,
    fine_paid BOOLEAN DEFAULT FALSE NOT NULL,
    notes TEXT,
    issued_by UUID NOT NULL REFERENCES users(id),
    returned_to UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_library_borrowings_book ON library_borrowings(book_id, status);
CREATE INDEX idx_library_borrowings_borrower ON library_borrowings(borrower_type, borrower_id, status);
CREATE INDEX idx_library_borrowings_overdue ON library_borrowings(due_date, status) WHERE status IN ('borrowed', 'overdue');

-- =====================================================
-- TRANSPORT MANAGEMENT TABLES
-- =====================================================

-- Transport Routes table
CREATE TABLE transport_routes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    route_name VARCHAR(255) NOT NULL,
    route_code VARCHAR(50),
    description TEXT,
    vehicle_registration VARCHAR(100),
    driver_name VARCHAR(255),
    driver_phone VARCHAR(20),
    capacity INTEGER CHECK (capacity > 0),
    monthly_fee DECIMAL(10, 2),
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_transport_routes_tenant ON transport_routes(tenant_id);
CREATE INDEX idx_transport_routes_org ON transport_routes(organization_id, is_active);

-- Route Stops table
CREATE TABLE route_stops (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    route_id UUID NOT NULL REFERENCES transport_routes(id) ON DELETE CASCADE,
    stop_name VARCHAR(255) NOT NULL,
    stop_order INTEGER NOT NULL CHECK (stop_order >= 1),
    pickup_time TIME,
    dropoff_time TIME,
    location_description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(route_id, stop_order)
);

CREATE INDEX idx_route_stops_route ON route_stops(route_id, stop_order);

-- Transport Assignments table (student-route assignments)
CREATE TABLE transport_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    route_id UUID NOT NULL REFERENCES transport_routes(id) ON DELETE CASCADE,
    stop_id UUID REFERENCES route_stops(id) ON DELETE SET NULL,
    academic_year_id UUID NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    start_date DATE NOT NULL,
    end_date DATE,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_transport_assignments_student ON transport_assignments(student_id, is_active);
CREATE INDEX idx_transport_assignments_route ON transport_assignments(route_id, is_active);

-- =====================================================
-- DOCUMENT MANAGEMENT TABLE
-- =====================================================

-- Documents table
CREATE TABLE documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    title VARCHAR(500) NOT NULL,
    description TEXT,
    file_name VARCHAR(500) NOT NULL,
    file_url TEXT NOT NULL,
    file_size BIGINT NOT NULL,
    file_type VARCHAR(100) NOT NULL,
    category VARCHAR(50) NOT NULL 
        CHECK (category IN ('policy', 'report', 'form', 'certificate', 'letter', 'photo', 'curriculum', 'other')),
    uploaded_by UUID NOT NULL REFERENCES users(id),
    access_level VARCHAR(50) DEFAULT 'staff_only' 
        CHECK (access_level IN ('public', 'staff_only', 'specific_users', 'admin_only')),
    related_entity_type VARCHAR(50),
    related_entity_id UUID,
    is_archived BOOLEAN DEFAULT FALSE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_documents_tenant ON documents(tenant_id, is_archived);
CREATE INDEX idx_documents_category ON documents(tenant_id, category);
CREATE INDEX idx_documents_related ON documents(related_entity_type, related_entity_id);

-- Auto-update triggers
CREATE TRIGGER update_library_books_updated_at BEFORE UPDATE ON library_books
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_library_borrowings_updated_at BEFORE UPDATE ON library_borrowings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_transport_routes_updated_at BEFORE UPDATE ON transport_routes
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_transport_assignments_updated_at BEFORE UPDATE ON transport_assignments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_documents_updated_at BEFORE UPDATE ON documents
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

COMMENT ON TABLE library_books IS 'Library book inventory';
COMMENT ON TABLE library_borrowings IS 'Book borrowing records';
COMMENT ON TABLE transport_routes IS 'School transport/bus routes';
COMMENT ON TABLE transport_assignments IS 'Student transport assignments';
COMMENT ON TABLE documents IS 'Document management system';



