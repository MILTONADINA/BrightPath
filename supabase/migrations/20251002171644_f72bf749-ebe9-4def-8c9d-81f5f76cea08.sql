-- Add country_preset_id reference to tenants table
ALTER TABLE tenants 
ADD COLUMN IF NOT EXISTS country_preset_id text REFERENCES country_presets(id);