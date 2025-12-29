-- =====================================================
-- Migration #39: Asset & Inventory Management
-- =====================================================
-- Description: Comprehensive asset tracking system for physical resources
-- Tables: asset_categories, assets, asset_maintenance, asset_transfers, inventory_items
-- Version: 1.0
-- Date: 2025-01-17
-- =====================================================

-- Asset Categories table
CREATE TABLE asset_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    category_name VARCHAR(255) NOT NULL,
    description TEXT,
    depreciation_rate DECIMAL(5, 2) CHECK (depreciation_rate >= 0 AND depreciation_rate <= 100),
    expected_lifespan_years INTEGER CHECK (expected_lifespan_years > 0),
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(tenant_id, category_name)
);

CREATE INDEX idx_asset_categories_tenant ON asset_categories(tenant_id);
CREATE INDEX idx_asset_categories_org ON asset_categories(organization_id);

COMMENT ON TABLE asset_categories IS 'Asset category definitions (IT Equipment, Furniture, Sports, Lab)';

-- Assets table
CREATE TABLE assets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    asset_category_id UUID NOT NULL REFERENCES asset_categories(id) ON DELETE RESTRICT,
    asset_name VARCHAR(255) NOT NULL,
    asset_code VARCHAR(100) NOT NULL,
    description TEXT,
    serial_number VARCHAR(255),
    manufacturer VARCHAR(255),
    model VARCHAR(255),
    purchase_date DATE,
    purchase_price DECIMAL(12, 2),
    supplier VARCHAR(255),
    warranty_expiry DATE,
    current_value DECIMAL(12, 2),
    location VARCHAR(255),
    assigned_to UUID REFERENCES staff(id) ON DELETE SET NULL,
    condition VARCHAR(50) DEFAULT 'good' CHECK (condition IN ('new', 'good', 'fair', 'poor', 'damaged', 'disposed')),
    status VARCHAR(50) DEFAULT 'in_use' CHECK (status IN ('in_use', 'in_storage', 'under_repair', 'disposed', 'missing')),
    barcode VARCHAR(255),
    photo_url TEXT,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(tenant_id, asset_code)
);

CREATE INDEX idx_assets_tenant ON assets(tenant_id);
CREATE INDEX idx_assets_org ON assets(organization_id);
CREATE INDEX idx_assets_category ON assets(asset_category_id);
CREATE INDEX idx_assets_assigned ON assets(assigned_to) WHERE assigned_to IS NOT NULL;
CREATE INDEX idx_assets_status ON assets(tenant_id, status);
CREATE INDEX idx_assets_barcode ON assets(barcode) WHERE barcode IS NOT NULL;

COMMENT ON TABLE assets IS 'Physical asset records with barcodes, serial numbers, and tracking';

-- Asset Maintenance table
CREATE TABLE asset_maintenance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    asset_id UUID NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
    maintenance_date DATE NOT NULL,
    maintenance_type VARCHAR(50) NOT NULL CHECK (maintenance_type IN ('routine', 'repair', 'upgrade', 'inspection')),
    description TEXT NOT NULL,
    cost DECIMAL(10, 2),
    performed_by VARCHAR(255),
    next_maintenance_due DATE,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_asset_maintenance_asset ON asset_maintenance(asset_id);
CREATE INDEX idx_asset_maintenance_date ON asset_maintenance(maintenance_date DESC);
CREATE INDEX idx_asset_maintenance_next_due ON asset_maintenance(next_maintenance_due) WHERE next_maintenance_due IS NOT NULL;

COMMENT ON TABLE asset_maintenance IS 'Asset maintenance history and schedules';

-- Asset Transfers table
CREATE TABLE asset_transfers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    asset_id UUID NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
    from_location VARCHAR(255),
    to_location VARCHAR(255) NOT NULL,
    from_user UUID REFERENCES users(id) ON DELETE SET NULL,
    to_user UUID REFERENCES users(id) ON DELETE SET NULL,
    transfer_date DATE NOT NULL DEFAULT CURRENT_DATE,
    reason TEXT,
    approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    approved_at TIMESTAMP WITH TIME ZONE,
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'completed')),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_asset_transfers_asset ON asset_transfers(asset_id);
CREATE INDEX idx_asset_transfers_from_user ON asset_transfers(from_user);
CREATE INDEX idx_asset_transfers_to_user ON asset_transfers(to_user);
CREATE INDEX idx_asset_transfers_date ON asset_transfers(transfer_date DESC);

COMMENT ON TABLE asset_transfers IS 'Asset movement tracking between locations and users';

-- Inventory Items table (consumables)
CREATE TABLE inventory_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    item_name VARCHAR(255) NOT NULL,
    item_code VARCHAR(100) NOT NULL,
    description TEXT,
    category VARCHAR(100) NOT NULL CHECK (category IN ('stationery', 'cleaning', 'lab_supplies', 'kitchen', 'medical', 'sports', 'other')),
    unit_of_measure VARCHAR(50) NOT NULL CHECK (unit_of_measure IN ('pieces', 'reams', 'boxes', 'liters', 'kg', 'meters', 'units')),
    current_stock DECIMAL(10, 2) DEFAULT 0 NOT NULL CHECK (current_stock >= 0),
    reorder_level DECIMAL(10, 2) DEFAULT 0 NOT NULL,
    unit_cost DECIMAL(10, 2),
    supplier VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(tenant_id, item_code)
);

CREATE INDEX idx_inventory_items_tenant ON inventory_items(tenant_id);
CREATE INDEX idx_inventory_items_org ON inventory_items(organization_id);
CREATE INDEX idx_inventory_items_category ON inventory_items(category);
CREATE INDEX idx_inventory_items_low_stock ON inventory_items(tenant_id) WHERE current_stock <= reorder_level;

COMMENT ON TABLE inventory_items IS 'Consumable inventory items (paper, markers, reagents, etc.)';

-- Auto-update triggers
CREATE TRIGGER update_asset_categories_updated_at BEFORE UPDATE ON asset_categories
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_assets_updated_at BEFORE UPDATE ON assets
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_asset_maintenance_updated_at BEFORE UPDATE ON asset_maintenance
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_asset_transfers_updated_at BEFORE UPDATE ON asset_transfers
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_inventory_items_updated_at BEFORE UPDATE ON inventory_items
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


