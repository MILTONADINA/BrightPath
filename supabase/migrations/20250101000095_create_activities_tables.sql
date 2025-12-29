-- Extra-Curricular Activities Tables
CREATE TABLE IF NOT EXISTS public.extra_curricular_activities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    activity_name TEXT NOT NULL,
    activity_type TEXT CHECK (activity_type IN ('sports', 'club', 'academic', 'arts', 'community_service', 'other')),
    description TEXT,
    coordinator_id UUID REFERENCES public.users(id), -- staff member
    meeting_schedule TEXT, -- e.g. "Fridays 4PM"
    location TEXT,
    max_participants INTEGER,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.activity_participation (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    activity_id UUID NOT NULL REFERENCES public.extra_curricular_activities(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    enrollment_date DATE DEFAULT CURRENT_DATE,
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'completed', 'dropped')),
    role TEXT, -- e.g. "Member", "Captain", "President"
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.activity_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    activity_id UUID NOT NULL REFERENCES public.extra_curricular_activities(id) ON DELETE CASCADE,
    session_date TIMESTAMPTZ NOT NULL,
    title TEXT,
    description TEXT,
    attendance_count INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- RLS
ALTER TABLE public.extra_curricular_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_participation ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_sessions ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Staff view activities" ON public.extra_curricular_activities FOR SELECT USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);
CREATE POLICY "Staff manage activities" ON public.extra_curricular_activities FOR ALL USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);

CREATE POLICY "Staff view participation" ON public.activity_participation FOR SELECT USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);
CREATE POLICY "Staff manage participation" ON public.activity_participation FOR ALL USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);

CREATE POLICY "Staff view sessions" ON public.activity_sessions FOR SELECT USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);
CREATE POLICY "Staff manage sessions" ON public.activity_sessions FOR ALL USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);
