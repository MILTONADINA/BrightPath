-- Add sports tables for athletic activities management
-- Migration: add_sports_tables

-- Sports teams table
CREATE TABLE IF NOT EXISTS public.sports_teams (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    sport VARCHAR(100) NOT NULL,
    category VARCHAR(100),
    coach_id UUID REFERENCES public.staff(id) ON DELETE SET NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sports_teams_tenant_id ON public.sports_teams(tenant_id);
CREATE INDEX IF NOT EXISTS idx_sports_teams_sport ON public.sports_teams(sport);

-- Sports events table (matches, tournaments, etc.)
CREATE TABLE IF NOT EXISTS public.sports_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    team_id UUID NOT NULL REFERENCES public.sports_teams(id) ON DELETE CASCADE,
    event_type VARCHAR(100) NOT NULL,
    opponent VARCHAR(255),
    venue VARCHAR(255),
    event_date TIMESTAMPTZ NOT NULL,
    result VARCHAR(50),
    score_for INTEGER,
    score_against INTEGER,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sports_events_tenant_id ON public.sports_events(tenant_id);
CREATE INDEX IF NOT EXISTS idx_sports_events_team_id ON public.sports_events(team_id);
CREATE INDEX IF NOT EXISTS idx_sports_events_date ON public.sports_events(event_date);

-- Sports team members table
CREATE TABLE IF NOT EXISTS public.sports_team_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    team_id UUID NOT NULL REFERENCES public.sports_teams(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    position VARCHAR(100),
    jersey_number INTEGER,
    status VARCHAR(50) DEFAULT 'active',
    joined_date TIMESTAMPTZ DEFAULT now(),
    left_date TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(team_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_sports_team_members_tenant_id ON public.sports_team_members(tenant_id);
CREATE INDEX IF NOT EXISTS idx_sports_team_members_team_id ON public.sports_team_members(team_id);
CREATE INDEX IF NOT EXISTS idx_sports_team_members_student_id ON public.sports_team_members(student_id);

-- Enable RLS
ALTER TABLE public.sports_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sports_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sports_team_members ENABLE ROW LEVEL SECURITY;

-- RLS policies for sports_teams
CREATE POLICY "Users can view sports teams in their tenant" ON public.sports_teams
    FOR SELECT USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

CREATE POLICY "Admins can manage sports teams" ON public.sports_teams
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'principal', 'teacher')));

-- RLS policies for sports_events
CREATE POLICY "Users can view sports events in their tenant" ON public.sports_events
    FOR SELECT USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

CREATE POLICY "Admins can manage sports events" ON public.sports_events
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'principal', 'teacher')));

-- RLS policies for sports_team_members
CREATE POLICY "Users can view sports team members in their tenant" ON public.sports_team_members
    FOR SELECT USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

CREATE POLICY "Admins can manage sports team members" ON public.sports_team_members
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'principal', 'teacher')));
