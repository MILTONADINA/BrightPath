-- Create calendar events table
CREATE TABLE public.calendar_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  event_type TEXT NOT NULL CHECK (event_type IN ('holiday', 'exam', 'term_start', 'term_end', 'meeting', 'sports', 'cultural', 'custom')),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_recurring BOOLEAN DEFAULT false,
  recurrence_rule TEXT,
  color TEXT,
  is_public_holiday BOOLEAN DEFAULT false,
  country_code TEXT,
  class_section_id UUID REFERENCES class_sections(id) ON DELETE CASCADE,
  created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users view events in their tenant"
  ON public.calendar_events
  FOR SELECT
  USING (tenant_id = get_user_tenant(auth.uid()));

CREATE POLICY "Admins manage events"
  ON public.calendar_events
  FOR ALL
  USING (
    tenant_id = get_user_tenant(auth.uid()) AND
    (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'principal'))
  );

-- Create table for country-specific settings
CREATE TABLE public.country_calendar_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  country_code TEXT NOT NULL,
  weekend_days INTEGER[] DEFAULT ARRAY[0, 6], -- 0=Sunday, 6=Saturday
  work_week_start INTEGER DEFAULT 1, -- 1=Monday
  academic_year_start_month INTEGER DEFAULT 1,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(tenant_id)
);

-- Enable RLS
ALTER TABLE public.country_calendar_settings ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users view their tenant's calendar settings"
  ON public.country_calendar_settings
  FOR SELECT
  USING (tenant_id = get_user_tenant(auth.uid()));

CREATE POLICY "Admins manage calendar settings"
  ON public.country_calendar_settings
  FOR ALL
  USING (
    tenant_id = get_user_tenant(auth.uid()) AND
    (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'owner'))
  );

-- Trigger for updated_at
CREATE TRIGGER update_calendar_events_updated_at
  BEFORE UPDATE ON public.calendar_events
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_country_calendar_settings_updated_at
  BEFORE UPDATE ON public.country_calendar_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Indexes
CREATE INDEX idx_calendar_events_tenant ON calendar_events(tenant_id);
CREATE INDEX idx_calendar_events_dates ON calendar_events(start_date, end_date);
CREATE INDEX idx_calendar_events_type ON calendar_events(event_type);
CREATE INDEX idx_calendar_events_class ON calendar_events(class_section_id);

-- Insert default public holidays for Kenya (example)
INSERT INTO public.calendar_events (tenant_id, title, event_type, start_date, end_date, is_public_holiday, country_code, color)
SELECT 
  t.id,
  'New Year''s Day',
  'holiday',
  '2025-01-01'::DATE,
  '2025-01-01'::DATE,
  true,
  'KE',
  '#EF4444'
FROM tenants t
WHERE t.country_code = 'KE'
ON CONFLICT DO NOTHING;

-- Common Kenyan holidays for 2025
INSERT INTO public.calendar_events (tenant_id, title, event_type, start_date, end_date, is_public_holiday, country_code, color)
SELECT 
  t.id,
  holiday.title,
  'holiday',
  holiday.date::DATE,
  holiday.date::DATE,
  true,
  'KE',
  '#EF4444'
FROM tenants t
CROSS JOIN (
  VALUES 
    ('Good Friday', '2025-04-18'),
    ('Easter Monday', '2025-04-21'),
    ('Labour Day', '2025-05-01'),
    ('Madaraka Day', '2025-06-01'),
    ('Eid al-Adha', '2025-06-16'),
    ('Mashujaa Day', '2025-10-20'),
    ('Jamhuri Day', '2025-12-12'),
    ('Christmas Day', '2025-12-25'),
    ('Boxing Day', '2025-12-26')
) AS holiday(title, date)
WHERE t.country_code = 'KE'
ON CONFLICT DO NOTHING;