-- K-12 Boarding Tables
CREATE TABLE IF NOT EXISTS public.dormitories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    capacity INTEGER DEFAULT 0,
    gender TEXT CHECK (gender IN ('male', 'female', 'mixed')),
    description TEXT,
    warden_id UUID REFERENCES public.users(id),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.dormitory_rooms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    dormitory_id UUID NOT NULL REFERENCES public.dormitories(id) ON DELETE CASCADE,
    room_number TEXT NOT NULL,
    capacity INTEGER DEFAULT 1,
    floor INTEGER,
    room_type TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Fix: ensure tenant_id exists if table was created by older migration
DO $$ 
BEGIN
    -- Dormitory Rooms
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'dormitory_rooms' AND column_name = 'tenant_id') THEN
        ALTER TABLE public.dormitory_rooms ADD COLUMN tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;
    END IF;
    -- University Hostels
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'university_hostels' AND column_name = 'tenant_id') THEN
        ALTER TABLE public.university_hostels ADD COLUMN tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;
    END IF;
    -- Hostel Rooms
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'hostel_rooms' AND column_name = 'tenant_id') THEN
        ALTER TABLE public.hostel_rooms ADD COLUMN tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;
    END IF;
    -- Hostel Allocations
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'hostel_allocations' AND column_name = 'tenant_id') THEN
        ALTER TABLE public.hostel_allocations ADD COLUMN tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;
    END IF;
    -- Mess Bills
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'mess_bills' AND column_name = 'tenant_id') THEN
        ALTER TABLE public.mess_bills ADD COLUMN tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.bed_allocations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    room_id UUID NOT NULL REFERENCES public.dormitory_rooms(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    academic_year_id UUID REFERENCES public.academic_years(id),
    status TEXT DEFAULT 'active',
    allocation_date DATE DEFAULT CURRENT_DATE,
    vacated_date DATE,
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.exeat_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    start_date TIMESTAMPTZ NOT NULL,
    end_date TIMESTAMPTZ NOT NULL,
    reason TEXT NOT NULL,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    approved_by UUID REFERENCES public.users(id),
    approved_at TIMESTAMPTZ,
    rejection_reason TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Tertiary Hostels Tables
CREATE TABLE IF NOT EXISTS public.university_hostels (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    hostel_name TEXT NOT NULL,
    hostel_type TEXT, -- e.g., 'undergraduate', 'postgraduate'
    total_capacity INTEGER,
    fee_per_semester INTEGER,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.hostel_rooms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    hostel_id UUID NOT NULL REFERENCES public.university_hostels(id) ON DELETE CASCADE,
    room_number TEXT NOT NULL,
    capacity INTEGER DEFAULT 1,
    room_type TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.hostel_allocations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    room_id UUID NOT NULL REFERENCES public.hostel_rooms(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    semester_id UUID, -- Assuming semesters table exists or referencing UUID
    status TEXT DEFAULT 'active',
    allocation_date DATE DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.mess_bills (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    month TEXT NOT NULL, -- e.g. '2024-01'
    amount INTEGER NOT NULL,
    payment_status TEXT DEFAULT 'unpaid' CHECK (payment_status IN ('paid', 'unpaid', 'partial')),
    generated_at TIMESTAMPTZ DEFAULT now(),
    created_at TIMESTAMPTZ DEFAULT now()
);

-- RLS
ALTER TABLE public.dormitories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dormitory_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bed_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exeat_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.university_hostels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hostel_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hostel_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mess_bills ENABLE ROW LEVEL SECURITY;

-- Policies (Standard Tenant Access)
CREATE POLICY "Staff view dormitories" ON public.dormitories FOR SELECT USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);
CREATE POLICY "Staff manage dormitories" ON public.dormitories FOR ALL USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);

CREATE POLICY "Staff view dorm rooms" ON public.dormitory_rooms FOR SELECT USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);
CREATE POLICY "Staff manage dorm rooms" ON public.dormitory_rooms FOR ALL USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);

CREATE POLICY "Staff view bed allocations" ON public.bed_allocations FOR SELECT USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);
CREATE POLICY "Staff manage bed allocations" ON public.bed_allocations FOR ALL USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);

CREATE POLICY "Staff view exeats" ON public.exeat_requests FOR SELECT USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);
CREATE POLICY "Staff manage exeats" ON public.exeat_requests FOR ALL USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);

CREATE POLICY "Staff view university hostels" ON public.university_hostels FOR SELECT USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);
CREATE POLICY "Staff manage university hostels" ON public.university_hostels FOR ALL USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);

CREATE POLICY "Staff view hostel rooms" ON public.hostel_rooms FOR SELECT USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);
CREATE POLICY "Staff manage hostel rooms" ON public.hostel_rooms FOR ALL USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);

CREATE POLICY "Staff view hostel allocations" ON public.hostel_allocations FOR SELECT USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);
CREATE POLICY "Staff manage hostel allocations" ON public.hostel_allocations FOR ALL USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);

CREATE POLICY "Staff view mess bills" ON public.mess_bills FOR SELECT USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);
CREATE POLICY "Staff manage mess bills" ON public.mess_bills FOR ALL USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);
