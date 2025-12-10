-- Add country_preset_id column to tenants table
-- This column stores the ID of the country_presets for country-specific settings

ALTER TABLE public.tenants 
ADD COLUMN IF NOT EXISTS country_preset_id text;

-- Add comment for documentation
COMMENT ON COLUMN public.tenants.country_preset_id IS 'Reference to country_presets table for localized settings like currency, grading scales, etc.';

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_tenants_country_preset_id ON public.tenants(country_preset_id);
