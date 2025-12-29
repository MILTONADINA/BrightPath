-- Migration: Add missing core tables
-- Description: Creates schools, email_logs, and other missing critical tables

-- 1. Schools table (if not exists)
CREATE TABLE IF NOT EXISTS public.schools (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    code VARCHAR(50) UNIQUE,
    type VARCHAR(50) DEFAULT 'k12' CHECK (type IN ('k12', 'tertiary', 'tvet', 'university')),
    level VARCHAR(50),
    address TEXT,
    city VARCHAR(100),
    state_province VARCHAR(100),
    country VARCHAR(100),
    postal_code VARCHAR(20),
    phone VARCHAR(50),
    email VARCHAR(255),
    website VARCHAR(255),
    logo_url TEXT,
    motto TEXT,
    founded_year INTEGER,
    academic_calendar VARCHAR(50),
    grading_system VARCHAR(50),
    language_of_instruction VARCHAR(50),
    curriculum VARCHAR(100),
    accreditation_status VARCHAR(50),
    accreditation_body VARCHAR(255),
    principal_id UUID REFERENCES public.profiles(id),
    settings JSONB DEFAULT '{}',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    archived_at TIMESTAMPTZ
);

-- 2. Email logs table
CREATE TABLE IF NOT EXISTS public.email_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    recipient_email VARCHAR(255) NOT NULL,
    subject TEXT,
    body TEXT,
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'delivered', 'failed', 'bounced')),
    provider VARCHAR(100),
    external_id VARCHAR(255),
    error_message TEXT,
    sent_at TIMESTAMPTZ,
    delivered_at TIMESTAMPTZ,
    opened_at TIMESTAMPTZ,
    clicked_at TIMESTAMPTZ,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Transport stops table
CREATE TABLE IF NOT EXISTS public.transport_stops (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    route_id UUID REFERENCES public.transport_routes(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    pickup_time TIME,
    dropoff_time TIME,
    sequence_order INTEGER,
    latitude DECIMAL(10, 8),
    longitude DECIMAL(11, 8),
    address TEXT,
    landmark TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Activity participants table
CREATE TABLE IF NOT EXISTS public.activity_participants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    activity_id UUID REFERENCES public.extra_curricular_activities(id) ON DELETE CASCADE,
    participant_id UUID NOT NULL, -- Can be student or staff
    participant_type VARCHAR(50) NOT NULL CHECK (participant_type IN ('student', 'staff')),
    role VARCHAR(50), -- 'member', 'leader', 'coordinator'
    joined_at DATE NOT NULL DEFAULT CURRENT_DATE,
    left_at DATE,
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'suspended')),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Dormitory assignments table
CREATE TABLE IF NOT EXISTS public.dormitory_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    dormitory_id UUID REFERENCES public.dormitories(id) ON DELETE CASCADE,
    student_id UUID REFERENCES public.students(id) ON DELETE CASCADE,
    room_number VARCHAR(50),
    bed_number VARCHAR(50),
    academic_year_id UUID REFERENCES public.academic_years(id),
    term_id UUID REFERENCES public.terms(id),
    assigned_date DATE NOT NULL DEFAULT CURRENT_DATE,
    vacated_date DATE,
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'transferred')),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(dormitory_id, room_number, bed_number, academic_year_id, term_id)
);

-- 6. Asset assignments table
CREATE TABLE IF NOT EXISTS public.asset_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    asset_id UUID REFERENCES public.assets(id) ON DELETE CASCADE,
    assigned_to UUID NOT NULL, -- Can be student, staff, or department
    assigned_to_type VARCHAR(50) NOT NULL CHECK (assigned_to_type IN ('student', 'staff', 'department', 'location')),
    assigned_date DATE NOT NULL DEFAULT CURRENT_DATE,
    returned_date DATE,
    expected_return_date DATE,
    condition_at_assignment VARCHAR(50),
    condition_at_return VARCHAR(50),
    notes TEXT,
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'returned', 'lost', 'damaged')),
    created_by UUID REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Disciplinary records table
CREATE TABLE IF NOT EXISTS public.disciplinary_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    student_id UUID REFERENCES public.students(id) ON DELETE CASCADE,
    incident_date DATE NOT NULL,
    incident_type VARCHAR(100) NOT NULL,
    description TEXT NOT NULL,
    location VARCHAR(255),
    witnesses TEXT,
    reported_by UUID REFERENCES public.profiles(id),
    severity VARCHAR(50) CHECK (severity IN ('minor', 'moderate', 'major', 'severe')),
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'investigating', 'resolved', 'dismissed', 'appealed')),
    investigation_notes TEXT,
    outcome TEXT,
    parent_notified BOOLEAN DEFAULT false,
    parent_notification_date DATE,
    follow_up_required BOOLEAN DEFAULT false,
    follow_up_date DATE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Disciplinary actions table
CREATE TABLE IF NOT EXISTS public.disciplinary_actions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    record_id UUID REFERENCES public.disciplinary_records(id) ON DELETE CASCADE,
    action_type VARCHAR(100) NOT NULL,
    description TEXT NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE,
    completed BOOLEAN DEFAULT false,
    completed_date DATE,
    reviewed_by UUID REFERENCES public.profiles(id),
    review_notes TEXT,
    appeal_status VARCHAR(50) CHECK (appeal_status IN ('none', 'pending', 'approved', 'denied')),
    appeal_notes TEXT,
    created_by UUID REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_schools_tenant_id ON public.schools(tenant_id);
CREATE INDEX IF NOT EXISTS idx_schools_organization_id ON public.schools(organization_id);
CREATE INDEX IF NOT EXISTS idx_schools_principal_id ON public.schools(principal_id);

CREATE INDEX IF NOT EXISTS idx_email_logs_tenant_id ON public.email_logs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_email_logs_recipient ON public.email_logs(recipient_email);
CREATE INDEX IF NOT EXISTS idx_email_logs_status ON public.email_logs(status);

CREATE INDEX IF NOT EXISTS idx_transport_stops_route_id ON public.transport_stops(route_id);
CREATE INDEX IF NOT EXISTS idx_transport_stops_tenant_id ON public.transport_stops(tenant_id);

CREATE INDEX IF NOT EXISTS idx_activity_participants_activity_id ON public.activity_participants(activity_id);
CREATE INDEX IF NOT EXISTS idx_activity_participants_participant_id ON public.activity_participants(participant_id);

CREATE INDEX IF NOT EXISTS idx_dormitory_assignments_dormitory_id ON public.dormitory_assignments(dormitory_id);
CREATE INDEX IF NOT EXISTS idx_dormitory_assignments_student_id ON public.dormitory_assignments(student_id);

CREATE INDEX IF NOT EXISTS idx_asset_assignments_asset_id ON public.asset_assignments(asset_id);
CREATE INDEX IF NOT EXISTS idx_asset_assignments_assigned_to ON public.asset_assignments(assigned_to);

CREATE INDEX IF NOT EXISTS idx_disciplinary_records_student_id ON public.disciplinary_records(student_id);
CREATE INDEX IF NOT EXISTS idx_disciplinary_records_reported_by ON public.disciplinary_records(reported_by);

CREATE INDEX IF NOT EXISTS idx_disciplinary_actions_record_id ON public.disciplinary_actions(record_id);

-- RLS Policies
ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transport_stops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dormitory_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asset_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.disciplinary_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.disciplinary_actions ENABLE ROW LEVEL SECURITY;

-- Basic tenant isolation policies
CREATE POLICY "schools_tenant_isolation" ON public.schools
    FOR ALL USING (tenant_id IN (
        SELECT tenant_id FROM public.user_roles WHERE user_id = auth.uid()
    ));

CREATE POLICY "email_logs_tenant_isolation" ON public.email_logs
    FOR ALL USING (tenant_id IN (
        SELECT tenant_id FROM public.user_roles WHERE user_id = auth.uid()
    ));

CREATE POLICY "transport_stops_tenant_isolation" ON public.transport_stops
    FOR ALL USING (tenant_id IN (
        SELECT tenant_id FROM public.user_roles WHERE user_id = auth.uid()
    ));

CREATE POLICY "activity_participants_tenant_isolation" ON public.activity_participants
    FOR ALL USING (tenant_id IN (
        SELECT tenant_id FROM public.user_roles WHERE user_id = auth.uid()
    ));

CREATE POLICY "dormitory_assignments_tenant_isolation" ON public.dormitory_assignments
    FOR ALL USING (tenant_id IN (
        SELECT tenant_id FROM public.user_roles WHERE user_id = auth.uid()
    ));

CREATE POLICY "asset_assignments_tenant_isolation" ON public.asset_assignments
    FOR ALL USING (tenant_id IN (
        SELECT tenant_id FROM public.user_roles WHERE user_id = auth.uid()
    ));

CREATE POLICY "disciplinary_records_tenant_isolation" ON public.disciplinary_records
    FOR ALL USING (tenant_id IN (
        SELECT tenant_id FROM public.user_roles WHERE user_id = auth.uid()
    ));

CREATE POLICY "disciplinary_actions_tenant_isolation" ON public.disciplinary_actions
    FOR ALL USING (tenant_id IN (
        SELECT tenant_id FROM public.user_roles WHERE user_id = auth.uid()
    ));
