-- Phase 2: Admission Number Configuration
CREATE TABLE IF NOT EXISTS public.admission_number_formats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  format_pattern TEXT NOT NULL, -- e.g., "{YEAR}-{LEVEL}-{COUNTER:4}"
  counter_start INTEGER DEFAULT 1,
  counter_current INTEGER DEFAULT 1,
  level_prefix JSONB, -- {"primary": "P", "secondary": "S"}
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.admission_counters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  format_id UUID REFERENCES public.admission_number_formats(id) ON DELETE CASCADE,
  year INTEGER NOT NULL,
  level TEXT,
  last_number INTEGER DEFAULT 0,
  UNIQUE(format_id, year, level)
);

-- Phase 2: Offline Content Packs
CREATE TABLE IF NOT EXISTS public.offline_packs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  course_id UUID REFERENCES public.courses(id) ON DELETE SET NULL,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  manifest JSONB NOT NULL, -- {files: [], version: "1.0"}
  size_bytes BIGINT,
  created_by UUID,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.admission_number_formats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admission_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offline_packs ENABLE ROW LEVEL SECURITY;

-- RLS Policies for admission_number_formats
CREATE POLICY "Admins manage admission formats"
ON public.admission_number_formats
FOR ALL
USING (tenant_id = get_user_tenant(auth.uid()) AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'principal'::app_role)));

CREATE POLICY "Staff view admission formats"
ON public.admission_number_formats
FOR SELECT
USING (tenant_id = get_user_tenant(auth.uid()));

-- RLS Policies for admission_counters
CREATE POLICY "Admins manage admission counters"
ON public.admission_counters
FOR ALL
USING (format_id IN (SELECT id FROM public.admission_number_formats WHERE tenant_id = get_user_tenant(auth.uid())) AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'principal'::app_role)));

CREATE POLICY "Staff view admission counters"
ON public.admission_counters
FOR SELECT
USING (format_id IN (SELECT id FROM public.admission_number_formats WHERE tenant_id = get_user_tenant(auth.uid())));

-- RLS Policies for offline_packs
CREATE POLICY "Staff manage offline packs"
ON public.offline_packs
FOR ALL
USING (tenant_id = get_user_tenant(auth.uid()) AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'teacher'::app_role) OR has_role(auth.uid(), 'hod'::app_role)));

CREATE POLICY "Students view offline packs"
ON public.offline_packs
FOR SELECT
USING (tenant_id = get_user_tenant(auth.uid()));

-- Triggers
CREATE TRIGGER update_admission_number_formats_updated_at
BEFORE UPDATE ON public.admission_number_formats
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_offline_packs_updated_at
BEFORE UPDATE ON public.offline_packs
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();