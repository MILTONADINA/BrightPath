-- Create Disciplinary Incidents Table
CREATE TABLE IF NOT EXISTS public.disciplinary_incidents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    incident_date DATE NOT NULL DEFAULT CURRENT_DATE,
    category TEXT NOT NULL,
    severity TEXT NOT NULL CHECK (severity IN ('minor', 'moderate', 'major', 'severe')),
    description TEXT NOT NULL,
    location TEXT,
    witnesses TEXT,
    status TEXT CHECK (status IN ('reported', 'investigating', 'resolved', 'closed')) DEFAULT 'reported',
    reported_by UUID REFERENCES public.users(id),
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Create Disciplinary Hearings Table
CREATE TABLE IF NOT EXISTS public.disciplinary_hearings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    incident_id UUID REFERENCES public.disciplinary_incidents(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    hearing_date TIMESTAMPTZ NOT NULL,
    panel_members TEXT, -- JSON or comma-separated names/IDs
    status TEXT DEFAULT 'scheduled',
    decision TEXT,
    hearing_notes TEXT,
    sanction_recommended TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Create Disciplinary Sanctions Table
CREATE TABLE IF NOT EXISTS public.disciplinary_sanctions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    incident_id UUID REFERENCES public.disciplinary_incidents(id) ON DELETE SET NULL,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    sanction_type TEXT NOT NULL,
    description TEXT,
    start_date DATE NOT NULL,
    end_date DATE,
    status TEXT DEFAULT 'active',
    issued_by UUID REFERENCES public.users(id),
    completion_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Create Counseling Sessions Table
CREATE TABLE IF NOT EXISTS public.counseling_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    counselor_id UUID REFERENCES public.users(id),
    session_date DATE NOT NULL DEFAULT CURRENT_DATE,
    session_type TEXT NOT NULL,
    notes TEXT,
    follow_up_required BOOLEAN DEFAULT false,
    follow_up_date DATE,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.disciplinary_incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.disciplinary_hearings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.disciplinary_sanctions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.counseling_sessions ENABLE ROW LEVEL SECURITY;

-- Create Policies (Simplified for Admins/Staff)
CREATE POLICY "Staff can view disciplinary records"
    ON public.disciplinary_incidents FOR SELECT
    USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);

CREATE POLICY "Staff can manage disciplinary records"
    ON public.disciplinary_incidents FOR ALL
    USING (
        tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
        -- Add role check strictly if needed
    );

-- Repeat for others
CREATE POLICY "Staff view hearings" ON public.disciplinary_hearings FOR SELECT USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);
CREATE POLICY "Staff manage hearings" ON public.disciplinary_hearings FOR ALL USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);

CREATE POLICY "Staff view sanctions" ON public.disciplinary_sanctions FOR SELECT USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);
CREATE POLICY "Staff manage sanctions" ON public.disciplinary_sanctions FOR ALL USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);

CREATE POLICY "Staff view counseling" ON public.counseling_sessions FOR SELECT USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);
CREATE POLICY "Staff manage counseling" ON public.counseling_sessions FOR ALL USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);
