-- Add country_preset_id column to tenants table
ALTER TABLE public.tenants 
ADD COLUMN IF NOT EXISTS country_preset_id TEXT;

-- Add comment for documentation
COMMENT ON COLUMN public.tenants.country_preset_id IS 'ISO country code or preset ID for country-specific configurations (Kenya, Nigeria, etc.)';

-- Add index for lookups
CREATE INDEX IF NOT EXISTS idx_tenants_country_preset_id 
ON public.tenants(country_preset_id);

-- Update existing tenants without country_preset_id to default to Kenya (KE)
-- This can be adjusted based on actual business requirements
UPDATE public.tenants 
SET country_preset_id = 'KE' 
WHERE country_preset_id IS NULL;
