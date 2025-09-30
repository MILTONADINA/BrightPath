-- Create system settings table for customizable validation rules
CREATE TABLE IF NOT EXISTS public.system_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  setting_key text NOT NULL,
  setting_value jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(tenant_id, setting_key)
);

ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- Only admins and owners can manage system settings
CREATE POLICY "Admins manage system settings"
ON public.system_settings
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'owner'::app_role));

-- Staff can view system settings for their tenant
CREATE POLICY "Staff view system settings"
ON public.system_settings
FOR SELECT
USING (tenant_id = get_user_tenant(auth.uid()));

-- Insert default validation settings
INSERT INTO public.system_settings (tenant_id, setting_key, setting_value)
SELECT 
  t.id,
  'validation_rules',
  jsonb_build_object(
    'student_id_format', jsonb_build_object('type', 'digits', 'length', 4, 'label', 'Student ID (4 digits)'),
    'employee_number_format', jsonb_build_object('type', 'alphanumeric', 'min_length', 4, 'max_length', 10, 'label', 'Employee Number'),
    'admission_number_format', jsonb_build_object('type', 'alphanumeric', 'min_length', 4, 'max_length', 15, 'label', 'Admission Number'),
    'password_rules', jsonb_build_object(
      'min_length', 8,
      'require_uppercase', true,
      'require_number', true,
      'require_symbol', true,
      'label', 'Password must be at least 8 characters with 1 uppercase, 1 number, and 1 symbol'
    ),
    'phone_format', jsonb_build_object('type', 'phone', 'format', 'E.164', 'label', 'Phone Number'),
    'email_domain_validation', jsonb_build_object('enabled', false, 'domains', jsonb_build_array('.edu'), 'label', 'Staff Email Domain')
  )
FROM public.tenants t
ON CONFLICT (tenant_id, setting_key) DO NOTHING;