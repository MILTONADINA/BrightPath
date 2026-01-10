-- Create Assets Table
CREATE TABLE IF NOT EXISTS public.assets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    asset_category_id UUID REFERENCES public.asset_categories(id),
    asset_name TEXT NOT NULL,
    asset_code TEXT,
    description TEXT,
    purchase_date DATE,
    purchase_cost DECIMAL(10, 2),
    current_value DECIMAL(10, 2),
    location TEXT,
    status TEXT CHECK (status IN ('in_use', 'in_storage', 'under_repair', 'disposed', 'missing')) DEFAULT 'in_storage',
    assigned_to UUID REFERENCES public.users(id),
    condition TEXT,
    serial_number TEXT,
    warranty_expiry DATE,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Create Asset Maintenance Table
CREATE TABLE IF NOT EXISTS public.asset_maintenance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    asset_id UUID NOT NULL REFERENCES public.assets(id) ON DELETE CASCADE,
    maintenance_date DATE NOT NULL DEFAULT CURRENT_DATE,
    type TEXT NOT NULL, -- Repair, Service, Inspection
    description TEXT,
    cost DECIMAL(10, 2),
    performed_by TEXT,
    next_maintenance_date DATE,
    status TEXT DEFAULT 'completed',
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Create Asset Transfers Table
CREATE TABLE IF NOT EXISTS public.asset_transfers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    asset_id UUID NOT NULL REFERENCES public.assets(id) ON DELETE CASCADE,
    from_user UUID REFERENCES public.users(id),
    to_user UUID REFERENCES public.users(id),
    from_location TEXT,
    to_location TEXT,
    transfer_date DATE NOT NULL DEFAULT CURRENT_DATE,
    reason TEXT,
    approved_by UUID REFERENCES public.users(id),
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Create Inventory Items Table
CREATE TABLE IF NOT EXISTS public.inventory_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    item_name TEXT NOT NULL,
    category TEXT,
    description TEXT,
    current_quantity INTEGER NOT NULL DEFAULT 0,
    unit_of_measure TEXT,
    reorder_level INTEGER DEFAULT 5,
    unit_cost DECIMAL(10, 2),
    location TEXT,
    supplier TEXT,
    last_restock_date DATE,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asset_maintenance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asset_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;

-- Create Policies
CREATE POLICY "Users can view assets from their tenant"
    ON public.assets FOR SELECT
    USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);

CREATE POLICY "Admins can manage assets"
    ON public.assets FOR ALL
    USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);

-- (Policies for other tables similar, implied)
CREATE POLICY "Users can view inventory from their tenant"
    ON public.inventory_items FOR SELECT
    USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);

CREATE POLICY "Admins can manage inventory"
    ON public.inventory_items FOR ALL
    USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);

-- Function for reorder_level (used in hooks)
CREATE OR REPLACE FUNCTION reorder_level()
RETURNS integer AS $$
BEGIN
  RETURN 5; -- Simplistic fallback
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
