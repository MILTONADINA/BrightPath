-- BrightPath / SchoolHub Africa - Fix: Create plan_instances table and add FK constraint
-- This migration creates plan_instances and plan_templates if they don't exist
-- Created: 2025-01-20

-- Plan templates table (if not exists)
CREATE TABLE IF NOT EXISTS plan_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    features JSONB DEFAULT '{}',
    parameters JSONB DEFAULT '{}',
    pricing JSONB DEFAULT '{}',
    version INTEGER DEFAULT 1,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Plan instances table (if not exists)
CREATE TABLE IF NOT EXISTS plan_instances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL,
    template_id UUID REFERENCES plan_templates(id) ON DELETE SET NULL,
    template_snapshot JSONB NOT NULL,
    monthly_price NUMERIC(10,2) NOT NULL,
    annual_price NUMERIC(10,2),
    effective_date DATE NOT NULL,
    end_date DATE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE plan_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE plan_instances ENABLE ROW LEVEL SECURITY;

-- Add triggers
CREATE TRIGGER update_plan_templates_updated_at BEFORE UPDATE ON plan_templates
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_plan_instances_updated_at BEFORE UPDATE ON plan_instances
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Add foreign key constraints if tables and columns exist
DO $$
BEGIN
    -- Add FK to tenant_plans
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'tenant_plans') THEN
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'tenant_plans' AND column_name = 'plan_instance_id') THEN
            IF NOT EXISTS (
                SELECT 1 FROM information_schema.table_constraints
                WHERE constraint_name = 'tenant_plans_plan_instance_id_fkey'
            ) THEN
                ALTER TABLE tenant_plans
                ADD CONSTRAINT tenant_plans_plan_instance_id_fkey
                FOREIGN KEY (plan_instance_id) REFERENCES plan_instances(id) ON DELETE SET NULL;
            END IF;
        END IF;
    END IF;

    -- Add FK to plan_entitlements
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'plan_entitlements') THEN
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'plan_entitlements' AND column_name = 'plan_instance_id') THEN
            IF NOT EXISTS (
                SELECT 1 FROM information_schema.table_constraints
                WHERE constraint_name = 'plan_entitlements_plan_instance_id_fkey'
            ) THEN
                ALTER TABLE plan_entitlements
                ADD CONSTRAINT plan_entitlements_plan_instance_id_fkey
                FOREIGN KEY (plan_instance_id) REFERENCES plan_instances(id) ON DELETE CASCADE;
            END IF;
        END IF;
    END IF;

    -- Add FK to contract_overrides
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'contract_overrides') THEN
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'contract_overrides' AND column_name = 'plan_instance_id') THEN
            IF NOT EXISTS (
                SELECT 1 FROM information_schema.table_constraints
                WHERE constraint_name = 'contract_overrides_plan_instance_id_fkey'
            ) THEN
                ALTER TABLE contract_overrides
                ADD CONSTRAINT contract_overrides_plan_instance_id_fkey
                FOREIGN KEY (plan_instance_id) REFERENCES plan_instances(id) ON DELETE SET NULL;
            END IF;
        END IF;
    END IF;
END $$;

DO $$ BEGIN
    RAISE NOTICE '✓ Plan instances fix migration applied successfully';
END $$;

