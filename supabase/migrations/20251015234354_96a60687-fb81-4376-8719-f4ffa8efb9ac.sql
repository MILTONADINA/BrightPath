-- Create course_units table for university-level course modules/units
CREATE TABLE IF NOT EXISTS public.course_units (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  course_id UUID REFERENCES public.courses(id) ON DELETE CASCADE NOT NULL,
  unit_code TEXT NOT NULL,
  unit_name TEXT NOT NULL,
  credits INTEGER,
  description TEXT,
  order_number INTEGER DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  UNIQUE(course_id, unit_code)
);

-- Enable RLS
ALTER TABLE public.course_units ENABLE ROW LEVEL SECURITY;

-- Admins manage course units
CREATE POLICY "Admins manage course units" ON public.course_units
FOR ALL
USING (
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'principal'::app_role)
);

-- Staff view course units
CREATE POLICY "Staff view course units" ON public.course_units
FOR SELECT
USING (
  tenant_id = get_user_tenant(auth.uid())
);

-- Add trigger for updated_at
CREATE TRIGGER update_course_units_updated_at
BEFORE UPDATE ON public.course_units
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();