-- =====================================================
-- Migration: Dashboard Support Tables
-- =====================================================
-- Description: Tables required by new role-based dashboards
-- Includes: Maintenance, Facilities, Lab, IT, Catering, Stores
-- Version: 1.0
-- Date: 2026-01-03
-- =====================================================

-- =====================================================
-- FACILITIES & MAINTENANCE
-- =====================================================

-- Facilities table
CREATE TABLE IF NOT EXISTS facilities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    type VARCHAR(100) NOT NULL CHECK (type IN ('building', 'classroom', 'laboratory', 'dormitory', 'office', 'sports', 'kitchen', 'library', 'auditorium', 'other')),
    location VARCHAR(255),
    capacity INTEGER,
    floor_area_sqm DECIMAL(10, 2),
    year_built INTEGER,
    last_inspection DATE,
    next_inspection_due DATE,
    status VARCHAR(50) DEFAULT 'operational' CHECK (status IN ('operational', 'under_maintenance', 'closed', 'under_renovation')),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_facilities_tenant ON facilities(tenant_id);
CREATE INDEX IF NOT EXISTS idx_facilities_type ON facilities(type);
CREATE INDEX IF NOT EXISTS idx_facilities_status ON facilities(status);

COMMENT ON TABLE facilities IS 'School facilities and buildings';

-- Maintenance Requests table
CREATE TABLE IF NOT EXISTS maintenance_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    facility_id UUID REFERENCES facilities(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL CHECK (category IN ('electrical', 'plumbing', 'hvac', 'structural', 'carpentry', 'painting', 'general', 'cleaning', 'landscaping')),
    priority VARCHAR(50) DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'on_hold', 'completed', 'cancelled')),
    description TEXT,
    location VARCHAR(255),
    reported_by UUID REFERENCES users(id) ON DELETE SET NULL,
    assigned_to UUID REFERENCES staff(id) ON DELETE SET NULL,
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    estimated_cost DECIMAL(12, 2),
    actual_cost DECIMAL(12, 2),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_maintenance_requests_tenant ON maintenance_requests(tenant_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_requests_facility ON maintenance_requests(facility_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_requests_status ON maintenance_requests(status);
CREATE INDEX IF NOT EXISTS idx_maintenance_requests_priority ON maintenance_requests(priority);

COMMENT ON TABLE maintenance_requests IS 'Work orders for facility maintenance and repairs';

-- =====================================================
-- LAB MANAGEMENT
-- =====================================================

-- Lab Equipment table
CREATE TABLE IF NOT EXISTS lab_equipment (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    asset_code VARCHAR(100) NOT NULL,
    category VARCHAR(100) CHECK (category IN ('chemistry', 'physics', 'biology', 'computer', 'electronics', 'general')),
    location VARCHAR(255),
    status VARCHAR(50) DEFAULT 'operational' CHECK (status IN ('operational', 'under_maintenance', 'out_of_order', 'retired')),
    purchase_date DATE,
    purchase_price DECIMAL(12, 2),
    warranty_expiry DATE,
    last_maintenance DATE,
    next_maintenance_due DATE,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(tenant_id, asset_code)
);

CREATE INDEX IF NOT EXISTS idx_lab_equipment_tenant ON lab_equipment(tenant_id);
CREATE INDEX IF NOT EXISTS idx_lab_equipment_status ON lab_equipment(status);

COMMENT ON TABLE lab_equipment IS 'Laboratory equipment and instruments';

-- Lab Maintenance table
CREATE TABLE IF NOT EXISTS lab_maintenance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    equipment_id UUID NOT NULL REFERENCES lab_equipment(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL CHECK (type IN ('routine', 'calibration', 'repair', 'replacement', 'cleaning')),
    description TEXT,
    scheduled_date DATE NOT NULL,
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'cancelled')),
    performed_by VARCHAR(255),
    cost DECIMAL(10, 2),
    completed_at TIMESTAMP WITH TIME ZONE,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_lab_maintenance_equipment ON lab_maintenance(equipment_id);
CREATE INDEX IF NOT EXISTS idx_lab_maintenance_status ON lab_maintenance(status);
CREATE INDEX IF NOT EXISTS idx_lab_maintenance_scheduled ON lab_maintenance(scheduled_date);

COMMENT ON TABLE lab_maintenance IS 'Laboratory equipment maintenance schedule';

-- Lab Chemicals table
CREATE TABLE IF NOT EXISTS lab_chemicals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    formula VARCHAR(100),
    category VARCHAR(100) CHECK (category IN ('reagent', 'solvent', 'acid', 'base', 'indicator', 'organic', 'inorganic', 'other')),
    quantity DECIMAL(10, 2) NOT NULL DEFAULT 0,
    unit VARCHAR(50) NOT NULL DEFAULT 'mL',
    hazard_class VARCHAR(100),
    storage_requirements TEXT,
    expiry_date DATE,
    location VARCHAR(255),
    msds_available BOOLEAN DEFAULT FALSE,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_lab_chemicals_tenant ON lab_chemicals(tenant_id);
CREATE INDEX IF NOT EXISTS idx_lab_chemicals_category ON lab_chemicals(category);
CREATE INDEX IF NOT EXISTS idx_lab_chemicals_low_stock ON lab_chemicals(tenant_id) WHERE quantity < 10;

COMMENT ON TABLE lab_chemicals IS 'Laboratory chemical inventory';

-- =====================================================
-- IT SUPPORT
-- =====================================================

-- IT Tickets table
CREATE TABLE IF NOT EXISTS it_tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL CHECK (category IN ('hardware', 'software', 'network', 'email', 'security', 'account', 'printing', 'other')),
    priority VARCHAR(50) DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'critical')),
    status VARCHAR(50) DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'on_hold', 'resolved', 'closed')),
    description TEXT,
    requested_by VARCHAR(255),
    requester_id UUID REFERENCES users(id) ON DELETE SET NULL,
    assigned_to UUID REFERENCES staff(id) ON DELETE SET NULL,
    resolution TEXT,
    resolved_at TIMESTAMP WITH TIME ZONE,
    first_response_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_it_tickets_tenant ON it_tickets(tenant_id);
CREATE INDEX IF NOT EXISTS idx_it_tickets_status ON it_tickets(status);
CREATE INDEX IF NOT EXISTS idx_it_tickets_priority ON it_tickets(priority);
CREATE INDEX IF NOT EXISTS idx_it_tickets_assigned ON it_tickets(assigned_to);

COMMENT ON TABLE it_tickets IS 'IT helpdesk support tickets';

-- IT Devices table
CREATE TABLE IF NOT EXISTS it_devices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    type VARCHAR(100) NOT NULL CHECK (type IN ('computer', 'laptop', 'tablet', 'printer', 'projector', 'server', 'network', 'phone', 'other')),
    asset_tag VARCHAR(100),
    serial_number VARCHAR(255),
    make VARCHAR(255),
    model VARCHAR(255),
    os VARCHAR(255),
    ip_address VARCHAR(45),
    mac_address VARCHAR(17),
    location VARCHAR(255),
    assigned_to VARCHAR(255),
    assigned_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    purchase_date DATE,
    warranty_expiry DATE,
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'under_repair', 'disposed', 'lost')),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(tenant_id, asset_tag)
);

CREATE INDEX IF NOT EXISTS idx_it_devices_tenant ON it_devices(tenant_id);
CREATE INDEX IF NOT EXISTS idx_it_devices_type ON it_devices(type);
CREATE INDEX IF NOT EXISTS idx_it_devices_status ON it_devices(status);

COMMENT ON TABLE it_devices IS 'IT device inventory';

-- =====================================================
-- CATERING & KITCHEN
-- =====================================================

-- Meal Plans table
CREATE TABLE IF NOT EXISTS meal_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    meal_type VARCHAR(50) NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'dinner', 'snack')),
    main_course VARCHAR(255) NOT NULL,
    sides TEXT,
    dessert VARCHAR(255),
    dietary_notes TEXT,
    estimated_servings INTEGER,
    actual_servings INTEGER,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(tenant_id, date, meal_type)
);

CREATE INDEX IF NOT EXISTS idx_meal_plans_tenant ON meal_plans(tenant_id);
CREATE INDEX IF NOT EXISTS idx_meal_plans_date ON meal_plans(date);

COMMENT ON TABLE meal_plans IS 'School meal planning and menu schedule';

-- Kitchen Inventory table
CREATE TABLE IF NOT EXISTS kitchen_inventory (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL CHECK (category IN ('dry_goods', 'fresh_produce', 'dairy', 'meat', 'beverages', 'spices', 'frozen', 'equipment', 'cleaning', 'other')),
    quantity DECIMAL(10, 2) NOT NULL DEFAULT 0,
    unit VARCHAR(50) NOT NULL,
    reorder_level DECIMAL(10, 2) DEFAULT 10,
    unit_cost DECIMAL(10, 2),
    supplier VARCHAR(255),
    expiry_date DATE,
    storage_location VARCHAR(255),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_kitchen_inventory_tenant ON kitchen_inventory(tenant_id);
CREATE INDEX IF NOT EXISTS idx_kitchen_inventory_category ON kitchen_inventory(category);
CREATE INDEX IF NOT EXISTS idx_kitchen_inventory_low_stock ON kitchen_inventory(tenant_id) WHERE quantity < reorder_level;

COMMENT ON TABLE kitchen_inventory IS 'Kitchen and catering inventory';

-- Food Orders table
CREATE TABLE IF NOT EXISTS food_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    supplier VARCHAR(255) NOT NULL,
    order_date DATE NOT NULL DEFAULT CURRENT_DATE,
    expected_delivery DATE,
    actual_delivery DATE,
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'ordered', 'delivered', 'cancelled')),
    total_amount DECIMAL(12, 2),
    notes TEXT,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_food_orders_tenant ON food_orders(tenant_id);
CREATE INDEX IF NOT EXISTS idx_food_orders_status ON food_orders(status);

COMMENT ON TABLE food_orders IS 'Food and kitchen supply orders';

-- =====================================================
-- STORES & INVENTORY
-- =====================================================

-- Store Items table
CREATE TABLE IF NOT EXISTS store_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    sku VARCHAR(100) NOT NULL,
    category VARCHAR(100) NOT NULL,
    description TEXT,
    current_quantity DECIMAL(10, 2) NOT NULL DEFAULT 0,
    min_stock_level DECIMAL(10, 2) DEFAULT 10,
    max_stock_level DECIMAL(10, 2),
    unit VARCHAR(50) NOT NULL DEFAULT 'units',
    unit_cost DECIMAL(10, 2),
    location VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(tenant_id, sku)
);

CREATE INDEX IF NOT EXISTS idx_store_items_tenant ON store_items(tenant_id);
CREATE INDEX IF NOT EXISTS idx_store_items_category ON store_items(category);
CREATE INDEX IF NOT EXISTS idx_store_items_low_stock ON store_items(tenant_id) WHERE current_quantity < min_stock_level;

COMMENT ON TABLE store_items IS 'General store inventory items';

-- Store Transactions table
CREATE TABLE IF NOT EXISTS store_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    item_id UUID NOT NULL REFERENCES store_items(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL CHECK (type IN ('stock_in', 'stock_out', 'adjustment', 'return')),
    quantity DECIMAL(10, 2) NOT NULL,
    reason VARCHAR(255),
    reference VARCHAR(255),
    performed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_store_transactions_tenant ON store_transactions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_store_transactions_item ON store_transactions(item_id);
CREATE INDEX IF NOT EXISTS idx_store_transactions_type ON store_transactions(type);
CREATE INDEX IF NOT EXISTS idx_store_transactions_date ON store_transactions(created_at DESC);

COMMENT ON TABLE store_transactions IS 'Store inventory movement transactions';

-- Store Requisitions table
CREATE TABLE IF NOT EXISTS store_requisitions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    item_id UUID REFERENCES store_items(id) ON DELETE SET NULL,
    item_name VARCHAR(255) NOT NULL,
    quantity DECIMAL(10, 2) NOT NULL,
    department VARCHAR(255),
    requested_by VARCHAR(255),
    requester_id UUID REFERENCES users(id) ON DELETE SET NULL,
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'fulfilled')),
    processed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    processed_at TIMESTAMP WITH TIME ZONE,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_store_requisitions_tenant ON store_requisitions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_store_requisitions_status ON store_requisitions(status);
CREATE INDEX IF NOT EXISTS idx_store_requisitions_requester ON store_requisitions(requester_id);

COMMENT ON TABLE store_requisitions IS 'Department requisitions for store items';

-- =====================================================
-- TRANSPORT EXTENSIONS (if vehicles table uses different name)
-- =====================================================

-- Add current_mileage column if not exists (MUST BE BEFORE VIEW CREATION)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'transport_vehicles' AND column_name = 'current_mileage'
    ) THEN
        ALTER TABLE transport_vehicles ADD COLUMN current_mileage INTEGER;
    END IF;
END $$;

-- Create vehicles alias view for dashboard compatibility
CREATE OR REPLACE VIEW vehicles AS
SELECT 
    id,
    tenant_id,
    organization_id,
    vehicle_registration AS registration_number,
    vehicle_type AS type,
    make,
    model,
    capacity,
    status,
    fuel_type,
    condition,
    last_service_date AS last_service,
    next_service_due,
    CASE WHEN next_service_due <= CURRENT_DATE THEN TRUE ELSE FALSE END AS service_due,
    current_mileage,
    created_at,
    updated_at
FROM transport_vehicles;

-- Transport Routes table (if not exists)
CREATE TABLE IF NOT EXISTS transport_routes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    start_point VARCHAR(255) NOT NULL,
    end_point VARCHAR(255) NOT NULL,
    distance_km DECIMAL(10, 2),
    estimated_time INTEGER, -- minutes
    stops JSONB,
    is_active BOOLEAN DEFAULT TRUE,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_transport_routes_tenant ON transport_routes(tenant_id);
CREATE INDEX IF NOT EXISTS idx_transport_routes_active ON transport_routes(is_active);

COMMENT ON TABLE transport_routes IS 'School bus routes';

-- Transport Trips table
CREATE TABLE IF NOT EXISTS transport_trips (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    vehicle_id UUID REFERENCES transport_vehicles(id) ON DELETE SET NULL,
    route_id UUID REFERENCES transport_routes(id) ON DELETE SET NULL,
    driver_id UUID REFERENCES transport_drivers(id) ON DELETE SET NULL,
    trip_date DATE NOT NULL,
    departure_time TIME,
    arrival_time TIME,
    purpose TEXT,
    status VARCHAR(50) DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'in_progress', 'completed', 'cancelled')),
    passenger_count INTEGER,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_transport_trips_tenant ON transport_trips(tenant_id);
CREATE INDEX IF NOT EXISTS idx_transport_trips_date ON transport_trips(trip_date);
CREATE INDEX IF NOT EXISTS idx_transport_trips_vehicle ON transport_trips(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_transport_trips_status ON transport_trips(status);

COMMENT ON TABLE transport_trips IS 'Scheduled transport trips';

-- Fuel Logs table
CREATE TABLE IF NOT EXISTS fuel_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    vehicle_id UUID NOT NULL REFERENCES transport_vehicles(id) ON DELETE CASCADE,
    date DATE NOT NULL DEFAULT CURRENT_DATE,
    liters DECIMAL(10, 2) NOT NULL,
    cost DECIMAL(12, 2) NOT NULL,
    odometer_reading INTEGER,
    fuel_station VARCHAR(255),
    receipt_number VARCHAR(100),
    recorded_by UUID REFERENCES users(id) ON DELETE SET NULL,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_fuel_logs_tenant ON fuel_logs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_fuel_logs_vehicle ON fuel_logs(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_fuel_logs_date ON fuel_logs(date DESC);

COMMENT ON TABLE fuel_logs IS 'Vehicle fuel consumption logs';

-- =====================================================
-- PROCUREMENT (additional tables)
-- =====================================================

-- Suppliers table
CREATE TABLE IF NOT EXISTS suppliers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    category VARCHAR(100),
    contact_person VARCHAR(255),
    contact_email VARCHAR(255),
    contact_phone VARCHAR(50),
    address TEXT,
    tax_id VARCHAR(100),
    payment_terms VARCHAR(100),
    rating DECIMAL(3, 2) CHECK (rating >= 0 AND rating <= 5),
    is_active BOOLEAN DEFAULT TRUE,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_suppliers_tenant ON suppliers(tenant_id);
CREATE INDEX IF NOT EXISTS idx_suppliers_category ON suppliers(category);
CREATE INDEX IF NOT EXISTS idx_suppliers_active ON suppliers(is_active);

COMMENT ON TABLE suppliers IS 'Vendor/supplier directory';

-- Purchase Requisitions table
CREATE TABLE IF NOT EXISTS purchase_requisitions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL,
    description TEXT,
    estimated_cost DECIMAL(12, 2),
    priority VARCHAR(50) DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'ordered', 'completed')),
    requested_by UUID REFERENCES users(id) ON DELETE SET NULL,
    approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    approved_at TIMESTAMP WITH TIME ZONE,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_purchase_requisitions_tenant ON purchase_requisitions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_purchase_requisitions_status ON purchase_requisitions(status);
CREATE INDEX IF NOT EXISTS idx_purchase_requisitions_priority ON purchase_requisitions(priority);

COMMENT ON TABLE purchase_requisitions IS 'Purchase requisition requests';

-- Purchase Orders table
CREATE TABLE IF NOT EXISTS purchase_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    po_number VARCHAR(100) NOT NULL,
    supplier_id UUID REFERENCES suppliers(id) ON DELETE SET NULL,
    requisition_id UUID REFERENCES purchase_requisitions(id) ON DELETE SET NULL,
    order_date DATE NOT NULL DEFAULT CURRENT_DATE,
    expected_delivery DATE,
    delivery_date DATE,
    total_amount DECIMAL(12, 2) NOT NULL,
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'shipped', 'delivered', 'cancelled')),
    payment_status VARCHAR(50) DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'partial', 'paid')),
    terms TEXT,
    notes TEXT,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(tenant_id, po_number)
);

CREATE INDEX IF NOT EXISTS idx_purchase_orders_tenant ON purchase_orders(tenant_id);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_supplier ON purchase_orders(supplier_id);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_status ON purchase_orders(status);

COMMENT ON TABLE purchase_orders IS 'Purchase orders to suppliers';

-- =====================================================
-- AUTO-UPDATE TRIGGERS
-- =====================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for all new tables
DO $$
DECLARE
    t TEXT;
BEGIN
    FOR t IN SELECT unnest(ARRAY[
        'facilities', 'maintenance_requests', 'lab_equipment', 'lab_maintenance', 
        'lab_chemicals', 'it_tickets', 'it_devices', 'meal_plans', 'kitchen_inventory',
        'food_orders', 'store_items', 'store_requisitions', 'transport_routes',
        'transport_trips', 'suppliers', 'purchase_requisitions', 'purchase_orders'
    ])
    LOOP
        EXECUTE format('
            DROP TRIGGER IF EXISTS update_%s_updated_at ON %I;
            CREATE TRIGGER update_%s_updated_at 
            BEFORE UPDATE ON %I
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
        ', t, t, t, t);
    END LOOP;
END $$;

-- =====================================================
-- RLS POLICIES (basic tenant isolation)
-- =====================================================

-- Enable RLS on all new tables
DO $$
DECLARE
    t TEXT;
BEGIN
    FOR t IN SELECT unnest(ARRAY[
        'facilities', 'maintenance_requests', 'lab_equipment', 'lab_maintenance', 
        'lab_chemicals', 'it_tickets', 'it_devices', 'meal_plans', 'kitchen_inventory',
        'food_orders', 'store_items', 'store_transactions', 'store_requisitions', 
        'transport_routes', 'transport_trips', 'fuel_logs', 'suppliers', 
        'purchase_requisitions', 'purchase_orders'
    ])
    LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', t);
        
        -- Create basic tenant isolation policy
        EXECUTE format('
            DROP POLICY IF EXISTS %s_tenant_isolation ON %I;
            CREATE POLICY %s_tenant_isolation ON %I
            FOR ALL USING (tenant_id = current_setting(''app.current_tenant_id'', true)::uuid);
        ', t, t, t, t);
    END LOOP;
END $$;
