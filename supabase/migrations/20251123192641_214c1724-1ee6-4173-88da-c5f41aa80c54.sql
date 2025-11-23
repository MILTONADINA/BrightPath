-- Comprehensive schema alignment to match code expectations

BEGIN;

-- Fix organization_institutions ambiguous relationship
-- Drop existing foreign keys and recreate with clear names
ALTER TABLE IF EXISTS public.organization_institutions
  DROP CONSTRAINT IF EXISTS organization_institutions_organization_id_fkey,
  DROP CONSTRAINT IF EXISTS organization_institutions_tenant_id_fkey;

ALTER TABLE IF EXISTS public.organization_institutions
  ADD CONSTRAINT organization_institutions_organization_id_fkey 
    FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE,
  ADD CONSTRAINT organization_institutions_tenant_id_fkey 
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;

-- Add missing columns to timetable_slots if needed
ALTER TABLE IF EXISTS public.timetable_slots
  ADD COLUMN IF NOT EXISTS room TEXT,
  ADD COLUMN IF NOT EXISTS term_id UUID REFERENCES public.terms(id);

-- Add missing columns to report_templates
ALTER TABLE IF EXISTS public.report_templates
  ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id),
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS variables JSONB DEFAULT '[]'::jsonb;

-- Add missing columns to user_sessions
ALTER TABLE IF EXISTS public.user_sessions
  ADD COLUMN IF NOT EXISTS device_info JSONB,
  ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMPTZ;

-- Add missing columns to tenant_addons
ALTER TABLE IF EXISTS public.tenant_addons
  ADD COLUMN IF NOT EXISTS limit_value INTEGER;

-- Add missing columns to system_metrics
ALTER TABLE IF EXISTS public.system_metrics
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id),
  ADD COLUMN IF NOT EXISTS unit TEXT DEFAULT 'count';

-- Fix tenant_feature_flags to match code expectations
ALTER TABLE IF EXISTS public.tenant_feature_flags
  ADD COLUMN IF NOT EXISTS rollout_percentage INTEGER CHECK (rollout_percentage >= 0 AND rollout_percentage <= 100),
  ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

-- Ensure class_sections has all needed columns
ALTER TABLE IF EXISTS public.class_sections
  ADD COLUMN IF NOT EXISTS program_id UUID REFERENCES public.programs(id);

-- Add institution_id to subscription_assignments if missing
ALTER TABLE IF EXISTS public.subscription_assignments
  ADD COLUMN IF NOT EXISTS institution_id UUID;

COMMIT;