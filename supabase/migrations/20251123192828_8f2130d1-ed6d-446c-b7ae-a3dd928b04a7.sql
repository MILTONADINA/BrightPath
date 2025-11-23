-- Continue schema alignment - fix remaining type mismatches (corrected)

BEGIN;

-- Fix subscription_assignments to have organization_id as required column
ALTER TABLE IF EXISTS public.subscription_assignments
  ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id);

-- Ensure organization_institutions has unique constraint to prevent ambiguous relationships
ALTER TABLE IF EXISTS public.organization_institutions
  DROP CONSTRAINT IF EXISTS organization_institutions_tenant_id_organization_id_key;

ALTER TABLE IF EXISTS public.organization_institutions
  ADD CONSTRAINT organization_institutions_tenant_id_organization_id_key 
    UNIQUE (tenant_id, organization_id);

-- Fix system_metrics - ensure correct structure
ALTER TABLE IF EXISTS public.system_metrics
  ALTER COLUMN metric_type SET NOT NULL,
  ALTER COLUMN value SET NOT NULL,
  ALTER COLUMN unit SET NOT NULL;

-- Fix tenant_addons structure for proper inserts
ALTER TABLE IF EXISTS public.tenant_addons
  ALTER COLUMN addon_key SET NOT NULL;

-- Add missing grading system fields to tenants
ALTER TABLE IF EXISTS public.tenants
  ADD COLUMN IF NOT EXISTS grading_system JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS default_passing_percentage INTEGER DEFAULT 50;

-- Ensure timetable_slots has tenant_id for multi-tenancy
ALTER TABLE IF EXISTS public.timetable_slots
  ADD COLUMN IF NOT EXISTS tenant_id UUID;

-- Add tenant_id if missing (from class_sections) - CORRECTED QUERY
UPDATE public.timetable_slots ts
SET tenant_id = (
  SELECT t.id 
  FROM public.class_sections cs
  JOIN public.programs pr ON pr.id = cs.program_id
  JOIN public.schools s ON s.id = pr.school_id
  JOIN public.tenants t ON t.id = s.tenant_id
  WHERE cs.id = ts.class_section_id
  LIMIT 1
)
WHERE ts.tenant_id IS NULL;

-- Now make tenant_id NOT NULL
ALTER TABLE IF EXISTS public.timetable_slots
  ALTER COLUMN tenant_id SET NOT NULL;

-- Add foreign key
ALTER TABLE IF EXISTS public.timetable_slots
  ADD CONSTRAINT timetable_slots_tenant_id_fkey 
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_timetable_slots_tenant_id ON public.timetable_slots(tenant_id);

COMMIT;