-- Migration: Add lab equipment, settings, and HOD delegation tables
-- Date: 2026-01-06

-- ============================================================================
-- LAB EQUIPMENT (Lab Technician functionality)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.lab_equipment (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    asset_code VARCHAR(100),
    description TEXT,
    category VARCHAR(100),
    location VARCHAR(255),
    status VARCHAR(50) NOT NULL DEFAULT 'operational',
    condition VARCHAR(50),
    purchase_date DATE,
    purchase_price DECIMAL(15, 2),
    warranty_expiry DATE,
    last_maintenance DATE,
    next_maintenance DATE,
    serial_number VARCHAR(100),
    manufacturer VARCHAR(255),
    model VARCHAR(255),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lab_equipment_tenant ON public.lab_equipment(tenant_id);
CREATE INDEX IF NOT EXISTS idx_lab_equipment_status ON public.lab_equipment(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_lab_equipment_created_at ON public.lab_equipment(created_at DESC);

-- ============================================================================
-- LAB MAINTENANCE RECORDS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.lab_maintenance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    equipment_id UUID NOT NULL REFERENCES public.lab_equipment(id) ON DELETE CASCADE,
    type VARCHAR(100) NOT NULL,
    description TEXT,
    scheduled_date DATE NOT NULL,
    completed_date TIMESTAMPTZ,
    status VARCHAR(50) NOT NULL DEFAULT 'pending',
    performed_by UUID REFERENCES public.staff(id),
    cost DECIMAL(15, 2),
    parts_used TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lab_maintenance_tenant ON public.lab_maintenance(tenant_id);
CREATE INDEX IF NOT EXISTS idx_lab_maintenance_equipment ON public.lab_maintenance(equipment_id);
CREATE INDEX IF NOT EXISTS idx_lab_maintenance_status ON public.lab_maintenance(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_lab_maintenance_scheduled ON public.lab_maintenance(scheduled_date);

-- ============================================================================
-- LAB CHEMICALS INVENTORY
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.lab_chemicals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    formula VARCHAR(100),
    cas_number VARCHAR(50),
    category VARCHAR(100),
    quantity DECIMAL(15, 4) NOT NULL DEFAULT 0,
    unit VARCHAR(50),
    min_quantity DECIMAL(15, 4),
    location VARCHAR(255),
    hazard_class VARCHAR(100),
    storage_conditions TEXT,
    expiry_date DATE,
    supplier VARCHAR(255),
    msds_available BOOLEAN DEFAULT false,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lab_chemicals_tenant ON public.lab_chemicals(tenant_id);
CREATE INDEX IF NOT EXISTS idx_lab_chemicals_category ON public.lab_chemicals(tenant_id, category);
CREATE INDEX IF NOT EXISTS idx_lab_chemicals_expiry ON public.lab_chemicals(expiry_date);

-- ============================================================================
-- AI SETTINGS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.ai_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL UNIQUE REFERENCES public.tenants(id) ON DELETE CASCADE,
    ai_enabled BOOLEAN NOT NULL DEFAULT false,
    model_preference VARCHAR(100) DEFAULT 'gpt-4',
    max_tokens INTEGER DEFAULT 2048,
    temperature DECIMAL(3, 2) DEFAULT 0.7,
    features_enabled TEXT[] DEFAULT '{}',
    rate_limit_per_hour INTEGER DEFAULT 100,
    content_moderation BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_settings_tenant ON public.ai_settings(tenant_id);

-- ============================================================================
-- ADMISSION NUMBER SETTINGS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.admission_number_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL UNIQUE REFERENCES public.tenants(id) ON DELETE CASCADE,
    prefix VARCHAR(20),
    suffix VARCHAR(20),
    start_number INTEGER NOT NULL DEFAULT 1,
    current_number INTEGER NOT NULL DEFAULT 1,
    pad_length INTEGER NOT NULL DEFAULT 4,
    format VARCHAR(100),
    academic_year_prefix BOOLEAN DEFAULT false,
    reset_yearly BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admission_number_settings_tenant ON public.admission_number_settings(tenant_id);

-- ============================================================================
-- DEPARTMENT DELEGATIONS (HOD functionality)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.department_delegations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    department_id UUID NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
    delegator_id UUID NOT NULL REFERENCES public.staff(id),
    delegate_id UUID NOT NULL REFERENCES public.staff(id),
    delegation_type VARCHAR(100) NOT NULL,
    permissions TEXT[] DEFAULT '{}',
    start_date DATE NOT NULL,
    end_date DATE,
    is_active BOOLEAN DEFAULT true,
    reason TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_department_delegations_tenant ON public.department_delegations(tenant_id);
CREATE INDEX IF NOT EXISTS idx_department_delegations_department ON public.department_delegations(department_id);
CREATE INDEX IF NOT EXISTS idx_department_delegations_delegator ON public.department_delegations(delegator_id);
CREATE INDEX IF NOT EXISTS idx_department_delegations_delegate ON public.department_delegations(delegate_id);
CREATE INDEX IF NOT EXISTS idx_department_delegations_active ON public.department_delegations(is_active) WHERE is_active = true;

-- ============================================================================
-- ROW-LEVEL SECURITY POLICIES
-- ============================================================================

-- Enable RLS on new tables
ALTER TABLE public.lab_equipment ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lab_maintenance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lab_chemicals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admission_number_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.department_delegations ENABLE ROW LEVEL SECURITY;

-- Create tenant isolation policies
CREATE POLICY lab_equipment_tenant_isolation ON public.lab_equipment
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY lab_maintenance_tenant_isolation ON public.lab_maintenance
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY lab_chemicals_tenant_isolation ON public.lab_chemicals
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY ai_settings_tenant_isolation ON public.ai_settings
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY admission_number_settings_tenant_isolation ON public.admission_number_settings
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY department_delegations_tenant_isolation ON public.department_delegations
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid);
