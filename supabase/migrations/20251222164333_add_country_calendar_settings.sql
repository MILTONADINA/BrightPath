-- Create country_calendar_settings table
CREATE TABLE IF NOT EXISTS public.country_calendar_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  country_code TEXT NOT NULL,
  weekend_days INTEGER[] DEFAULT '{0,6}', -- Default: Sunday(0), Saturday(6)
  work_week_start INTEGER DEFAULT 1 CHECK (work_week_start >= 0 AND work_week_start <= 6), -- Monday = 1
  academic_year_start_month INTEGER DEFAULT 1 CHECK (academic_year_start_month >= 1 AND academic_year_start_month <= 12),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  UNIQUE(tenant_id, country_code)
);

-- Add indexes
CREATE INDEX IF NOT EXISTS idx_country_calendar_settings_tenant ON public.country_calendar_settings(tenant_id);
CREATE INDEX IF NOT EXISTS idx_country_calendar_settings_country ON public.country_calendar_settings(country_code);

-- Enable RLS
ALTER TABLE public.country_calendar_settings ENABLE ROW LEVEL SECURITY;

-- Tenant isolation policy
CREATE POLICY "country_calendar_settings_tenant_isolation"
  ON public.country_calendar_settings
  FOR ALL
  USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

-- Add comments
COMMENT ON TABLE public.country_calendar_settings IS 'Calendar settings specific to countries/regions';
COMMENT ON COLUMN public.country_calendar_settings.weekend_days IS 'Array of weekend day numbers (0=Sunday, 6=Saturday)';
COMMENT ON COLUMN public.country_calendar_settings.work_week_start IS 'Day of week that work week starts (1=Monday)';
COMMENT ON COLUMN public.country_calendar_settings.academic_year_start_month IS 'Month when academic year typically starts';
