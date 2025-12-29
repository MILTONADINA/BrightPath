-- =====================================================
-- Migration #50: Transport Fleet Management
-- =====================================================
-- Description: Vehicle and driver management for school transport
-- Tables: transport_vehicles, transport_drivers, driver_vehicle_assignments
-- Version: 1.0
-- Date: 2025-01-17
-- =====================================================

-- Transport Vehicles table
CREATE TABLE transport_vehicles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    vehicle_registration VARCHAR(50) NOT NULL,
    vehicle_type VARCHAR(50) NOT NULL CHECK (vehicle_type IN ('bus', 'van', 'minibus', 'car')),
    make VARCHAR(100),
    model VARCHAR(100),
    year INTEGER,
    capacity INTEGER NOT NULL CHECK (capacity > 0),
    insurance_policy VARCHAR(100),
    insurance_expiry DATE,
    last_service_date DATE,
    next_service_due DATE,
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'maintenance', 'out_of_service', 'retired')),
    condition VARCHAR(50) DEFAULT 'good' CHECK (condition IN ('excellent', 'good', 'fair', 'poor')),
    fuel_type VARCHAR(50) CHECK (fuel_type IN ('petrol', 'diesel', 'electric', 'hybrid')),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(tenant_id, vehicle_registration)
);

CREATE INDEX idx_transport_vehicles_tenant ON transport_vehicles(tenant_id);
CREATE INDEX idx_transport_vehicles_org ON transport_vehicles(organization_id);
CREATE INDEX idx_transport_vehicles_status ON transport_vehicles(tenant_id, status);

COMMENT ON TABLE transport_vehicles IS 'School transport fleet vehicles';

-- Transport Drivers table
CREATE TABLE transport_drivers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    staff_id UUID REFERENCES staff(id) ON DELETE SET NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    national_id VARCHAR(100),
    license_number VARCHAR(100) NOT NULL,
    license_expiry DATE NOT NULL,
    license_class VARCHAR(50),
    date_of_birth DATE,
    hire_date DATE,
    emergency_contact_name VARCHAR(255),
    emergency_contact_phone VARCHAR(20),
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'on_leave', 'suspended', 'resigned')),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_transport_drivers_tenant ON transport_drivers(tenant_id);
CREATE INDEX idx_transport_drivers_org ON transport_drivers(organization_id);
CREATE INDEX idx_transport_drivers_staff ON transport_drivers(staff_id);
CREATE INDEX idx_transport_drivers_status ON transport_drivers(tenant_id, status);

COMMENT ON TABLE transport_drivers IS 'School transport drivers';

-- Driver Vehicle Assignments table
CREATE TABLE driver_vehicle_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    driver_id UUID NOT NULL REFERENCES transport_drivers(id) ON DELETE CASCADE,
    vehicle_id UUID NOT NULL REFERENCES transport_vehicles(id) ON DELETE CASCADE,
    route_id UUID REFERENCES transport_routes(id) ON DELETE SET NULL,
    assignment_date DATE DEFAULT CURRENT_DATE NOT NULL,
    end_date DATE,
    is_primary BOOLEAN DEFAULT TRUE,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    CHECK (end_date IS NULL OR end_date >= assignment_date)
);

CREATE INDEX idx_driver_vehicle_assignments_tenant ON driver_vehicle_assignments(tenant_id);
CREATE INDEX idx_driver_vehicle_assignments_driver ON driver_vehicle_assignments(driver_id);
CREATE INDEX idx_driver_vehicle_assignments_vehicle ON driver_vehicle_assignments(vehicle_id);
CREATE INDEX idx_driver_vehicle_assignments_route ON driver_vehicle_assignments(route_id);
CREATE INDEX idx_driver_vehicle_assignments_active ON driver_vehicle_assignments(tenant_id) WHERE end_date IS NULL;

COMMENT ON TABLE driver_vehicle_assignments IS 'Driver assignments to vehicles and routes';

-- Auto-update triggers
CREATE TRIGGER update_transport_vehicles_updated_at BEFORE UPDATE ON transport_vehicles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_transport_drivers_updated_at BEFORE UPDATE ON transport_drivers
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_driver_vehicle_assignments_updated_at BEFORE UPDATE ON driver_vehicle_assignments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


