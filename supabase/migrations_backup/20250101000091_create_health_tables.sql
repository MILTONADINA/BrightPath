-- Create Medical Records Table
CREATE TABLE IF NOT EXISTS public.medical_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    blood_group TEXT,
    genotype TEXT,
    known_allergies TEXT,
    current_medications TEXT,
    medical_conditions TEXT,
    disabilities TEXT,
    emergency_medical_contact TEXT,
    insurance_provider TEXT,
    insurance_policy_number TEXT,
    special_dietary_requirements TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(student_id)
);

-- Create Clinic Visits Table
CREATE TABLE IF NOT EXISTS public.clinic_visits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    visit_date DATE NOT NULL DEFAULT CURRENT_DATE,
    visit_time TIME NOT NULL DEFAULT CURRENT_TIME,
    reason TEXT NOT NULL,
    treatment TEXT,
    status TEXT CHECK (status IN ('observation', 'discharged', 'admitted', 'referred')) DEFAULT 'observation',
    notes TEXT,
    attended_by UUID REFERENCES public.users(id),
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.medical_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinic_visits ENABLE ROW LEVEL SECURITY;

-- Create Policies
CREATE POLICY "Users can view medical records from their tenant"
    ON public.medical_records FOR SELECT
    USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);

CREATE POLICY "Nurses and Admins can manage medical records"
    ON public.medical_records FOR ALL
    USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);

CREATE POLICY "Users can view clinic visits from their tenant"
    ON public.clinic_visits FOR SELECT
    USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);

CREATE POLICY "Nurses and Admins can manage clinic visits"
    ON public.clinic_visits FOR ALL
    USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);
