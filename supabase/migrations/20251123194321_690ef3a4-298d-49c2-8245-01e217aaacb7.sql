-- Continue comprehensive schema alignment (Part 2 - Skip tenant_id backfill)

-- Fix organization_institutions relationships
ALTER TABLE organization_institutions DROP CONSTRAINT IF EXISTS organization_institutions_tenant_id_fkey;
ALTER TABLE organization_institutions DROP CONSTRAINT IF EXISTS organization_institutions_organization_id_fkey;

ALTER TABLE organization_institutions 
  ADD CONSTRAINT organization_institutions_tenant_id_fkey 
  FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

ALTER TABLE organization_institutions 
  ADD CONSTRAINT organization_institutions_organization_id_fkey 
  FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE;

-- Ensure unique constraint exists
ALTER TABLE organization_institutions 
  DROP CONSTRAINT IF EXISTS organization_institutions_tenant_org_unique;
ALTER TABLE organization_institutions 
  ADD CONSTRAINT organization_institutions_tenant_org_unique 
  UNIQUE (tenant_id, organization_id);

-- Add missing columns to subscription_assignments if they don't exist
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_schema = 'public' 
                 AND table_name = 'subscription_assignments' 
                 AND column_name = 'institution_id') THEN
    ALTER TABLE subscription_assignments ADD COLUMN institution_id UUID REFERENCES schools(id);
  END IF;
END $$;

-- Add missing columns to report_templates
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_schema = 'public' 
                 AND table_name = 'report_templates' 
                 AND column_name = 'variables') THEN
    ALTER TABLE report_templates ADD COLUMN variables JSONB;
  END IF;
END $$;

-- Ensure tenant_addons has limit_value as NOT NULL with default
ALTER TABLE tenant_addons ALTER COLUMN limit_value SET DEFAULT 0;
UPDATE tenant_addons SET limit_value = 0 WHERE limit_value IS NULL;
ALTER TABLE tenant_addons ALTER COLUMN limit_value SET NOT NULL;

-- Ensure system_metrics columns are NOT NULL
ALTER TABLE system_metrics ALTER COLUMN metric_type SET NOT NULL;
ALTER TABLE system_metrics ALTER COLUMN value SET NOT NULL;
ALTER TABLE system_metrics ALTER COLUMN unit SET NOT NULL;

-- Add grading_system and default_passing_percentage to tenants
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_schema = 'public' 
                 AND table_name = 'tenants' 
                 AND column_name = 'grading_system') THEN
    ALTER TABLE tenants ADD COLUMN grading_system JSONB;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_schema = 'public' 
                 AND table_name = 'tenants' 
                 AND column_name = 'default_passing_percentage') THEN
    ALTER TABLE tenants ADD COLUMN default_passing_percentage NUMERIC DEFAULT 50;
  END IF;
END $$;

-- Make tenant_id nullable for now (will fix in code)
ALTER TABLE timetable_slots ALTER COLUMN tenant_id DROP NOT NULL;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_organization_institutions_tenant ON organization_institutions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_organization_institutions_org ON organization_institutions(organization_id);
CREATE INDEX IF NOT EXISTS idx_subscription_assignments_institution ON subscription_assignments(institution_id);
CREATE INDEX IF NOT EXISTS idx_timetable_slots_tenant ON timetable_slots(tenant_id);