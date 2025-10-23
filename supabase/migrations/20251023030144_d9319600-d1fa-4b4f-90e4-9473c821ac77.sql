-- Create tenant_config table for storing per-tenant localization settings
CREATE TABLE IF NOT EXISTS public.tenant_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(tenant_id)
);

-- Enable RLS
ALTER TABLE public.tenant_config ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view their tenant config"
  ON public.tenant_config
  FOR SELECT
  USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

CREATE POLICY "Platform admins can manage all tenant configs"
  ON public.tenant_config
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid()
      AND role = 'platform_admin'
    )
  );

CREATE POLICY "Owners can manage their tenant config"
  ON public.tenant_config
  FOR ALL
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.user_roles
      WHERE user_id = auth.uid()
      AND role IN ('owner', 'admin')
    )
  );

-- Trigger for updated_at
CREATE TRIGGER update_tenant_config_updated_at
  BEFORE UPDATE ON public.tenant_config
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default configs for existing tenants
INSERT INTO public.tenant_config (tenant_id, config)
SELECT 
  id,
  jsonb_build_object(
    'currency', jsonb_build_object(
      'code', COALESCE(currency, 'KES'),
      'symbol', CASE COALESCE(currency, 'KES')
        WHEN 'KES' THEN 'KSh'
        WHEN 'UGX' THEN 'USh'
        WHEN 'TZS' THEN 'TSh'
        WHEN 'NGN' THEN '₦'
        ELSE 'KSh'
      END,
      'name', CASE COALESCE(currency, 'KES')
        WHEN 'KES' THEN 'Kenyan Shilling'
        WHEN 'UGX' THEN 'Ugandan Shilling'
        WHEN 'TZS' THEN 'Tanzanian Shilling'
        WHEN 'NGN' THEN 'Nigerian Naira'
        ELSE 'Kenyan Shilling'
      END,
      'decimals', CASE COALESCE(currency, 'KES')
        WHEN 'UGX' THEN 0
        WHEN 'TZS' THEN 0
        ELSE 2
      END,
      'position', 'before'
    ),
    'phone', jsonb_build_object(
      'country_code', COALESCE(country_code, 'KE'),
      'dial_code', CASE COALESCE(country_code, 'KE')
        WHEN 'KE' THEN '+254'
        WHEN 'UG' THEN '+256'
        WHEN 'TZ' THEN '+255'
        WHEN 'NG' THEN '+234'
        ELSE '+254'
      END,
      'format', CASE COALESCE(country_code, 'KE')
        WHEN 'KE' THEN '+254 XXX XXX XXX'
        WHEN 'UG' THEN '+256 XXX XXX XXX'
        WHEN 'TZ' THEN '+255 XXX XXX XXX'
        WHEN 'NG' THEN '+234 XXX XXX XXXX'
        ELSE '+254 XXX XXX XXX'
      END,
      'validation_regex', CASE COALESCE(country_code, 'KE')
        WHEN 'KE' THEN '^\+254[17]\d{8}$'
        WHEN 'UG' THEN '^\+256[37]\d{8}$'
        WHEN 'TZ' THEN '^\+255[67]\d{8}$'
        WHEN 'NG' THEN '^\+234[789]\d{9}$'
        ELSE '^\+254[17]\d{8}$'
      END,
      'example', CASE COALESCE(country_code, 'KE')
        WHEN 'KE' THEN '+254712345678'
        WHEN 'UG' THEN '+256712345678'
        WHEN 'TZ' THEN '+255712345678'
        WHEN 'NG' THEN '+2348012345678'
        ELSE '+254712345678'
      END
    ),
    'locale', jsonb_build_object(
      'code', 'en-' || COALESCE(country_code, 'KE'),
      'language', 'en',
      'date_format', 'DD/MM/YYYY',
      'time_format', CASE COALESCE(country_code, 'KE') WHEN 'NG' THEN '12h' ELSE '24h' END,
      'first_day_of_week', 1,
      'timezone', CASE COALESCE(country_code, 'KE')
        WHEN 'KE' THEN 'Africa/Nairobi'
        WHEN 'UG' THEN 'Africa/Kampala'
        WHEN 'TZ' THEN 'Africa/Dar_es_Salaam'
        WHEN 'NG' THEN 'Africa/Lagos'
        ELSE 'Africa/Nairobi'
      END
    ),
    'grading', jsonb_build_object(
      'system', 'percentage',
      'scale_min', 0,
      'scale_max', 100,
      'passing_grade', 50,
      'grade_labels', jsonb_build_array(
        jsonb_build_object('min', 80, 'max', 100, 'label', 'A', 'description', 'Excellent'),
        jsonb_build_object('min', 70, 'max', 79, 'label', 'B', 'description', 'Very Good'),
        jsonb_build_object('min', 60, 'max', 69, 'label', 'C', 'description', 'Good'),
        jsonb_build_object('min', 50, 'max', 59, 'label', 'D', 'description', 'Satisfactory'),
        jsonb_build_object('min', 0, 'max', 49, 'label', 'E', 'description', 'Fail')
      )
    )
  )
FROM public.tenants
ON CONFLICT (tenant_id) DO NOTHING;

-- Add helpful comment
COMMENT ON TABLE public.tenant_config IS 'Stores per-tenant localization settings including currency, phone formats, locale, and grading systems';
COMMENT ON COLUMN public.tenant_config.config IS 'JSONB object containing currency, phone, locale, and grading configuration';