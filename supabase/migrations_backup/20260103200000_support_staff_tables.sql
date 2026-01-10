-- ============================================================================
-- Additional Institution-Specific Tables Migration
-- Created: 2026-01-03
-- Description: Adds ONLY NEW tables for remaining institution-specific features
-- NOTE: Support staff tables (Maintenance, Catering, IT, Stores) already exist
--       in 20260103130000_dashboard_support_tables.sql
-- ============================================================================

-- ============================================================================
-- PRE-PRIMARY: Activity Assessments
-- ============================================================================

CREATE TABLE IF NOT EXISTS activity_assessments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    activity_type TEXT NOT NULL CHECK (activity_type IN ('play', 'art', 'music', 'movement', 'sensory', 'social', 'language', 'cognitive')),
    activity_name TEXT NOT NULL,
    assessment_date DATE NOT NULL,
    engagement_level TEXT CHECK (engagement_level IN ('high', 'moderate', 'low', 'disengaged')),
    skill_demonstrated TEXT[],
    observations TEXT,
    photos JSONB, -- Array of photo URLs
    assessed_by UUID NOT NULL REFERENCES profiles(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_assessments_student ON activity_assessments(tenant_id, student_id);
CREATE INDEX IF NOT EXISTS idx_activity_assessments_date ON activity_assessments(assessment_date DESC);

COMMENT ON TABLE activity_assessments IS 'Pre-Primary activity-based assessments for skill documentation';

-- ============================================================================
-- PRIMARY: KCPE Prep modules and progress
-- ============================================================================

CREATE TABLE IF NOT EXISTS kcpe_prep_modules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    subject TEXT NOT NULL CHECK (subject IN ('mathematics', 'english', 'kiswahili', 'science', 'social_studies', 'religious_education')),
    topic TEXT NOT NULL,
    subtopic TEXT,
    difficulty_level TEXT DEFAULT 'medium' CHECK (difficulty_level IN ('easy', 'medium', 'hard')),
    content JSONB, -- Learning content
    practice_questions JSONB, -- Array of questions
    is_active BOOLEAN DEFAULT true,
    sequence_order INTEGER,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_kcpe_prep_modules_subject ON kcpe_prep_modules(tenant_id, subject);

COMMENT ON TABLE kcpe_prep_modules IS 'KCPE exam preparation learning modules';

CREATE TABLE IF NOT EXISTS kcpe_student_progress (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    module_id UUID NOT NULL REFERENCES kcpe_prep_modules(id),
    status TEXT DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'completed')),
    score NUMERIC(5,2),
    attempts INTEGER DEFAULT 0,
    time_spent_minutes INTEGER DEFAULT 0,
    last_accessed TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(student_id, module_id)
);

CREATE INDEX IF NOT EXISTS idx_kcpe_student_progress_student ON kcpe_student_progress(tenant_id, student_id);

COMMENT ON TABLE kcpe_student_progress IS 'Student progress through KCPE prep modules';

-- ============================================================================
-- JSS: Practical Assessments (CBC specific)
-- ============================================================================

CREATE TABLE IF NOT EXISTS jss_practical_assessments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    subject TEXT NOT NULL, -- Home Science, Agriculture, Art, etc.
    class_id UUID REFERENCES classes(id),
    assessment_name TEXT NOT NULL,
    description TEXT,
    skills_assessed TEXT[],
    rubric JSONB,
    max_score NUMERIC(5,2) NOT NULL,
    assessment_date DATE NOT NULL,
    created_by UUID NOT NULL REFERENCES profiles(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_jss_practical_assessments_class ON jss_practical_assessments(tenant_id, class_id);

COMMENT ON TABLE jss_practical_assessments IS 'JSS practical/hands-on assessments for CBC subjects';

CREATE TABLE IF NOT EXISTS jss_practical_scores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    assessment_id UUID NOT NULL REFERENCES jss_practical_assessments(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    score NUMERIC(5,2),
    skill_breakdown JSONB,
    teacher_comments TEXT,
    graded_by UUID NOT NULL REFERENCES profiles(id),
    graded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(assessment_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_jss_practical_scores_student ON jss_practical_scores(tenant_id, student_id);

COMMENT ON TABLE jss_practical_scores IS 'Student scores for JSS practical assessments';

-- ============================================================================
-- JSS: Career Exploration
-- ============================================================================

CREATE TABLE IF NOT EXISTS career_exploration_activities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    activity_type TEXT NOT NULL CHECK (activity_type IN ('interest_survey', 'career_talk', 'site_visit', 'job_shadowing', 'skills_workshop', 'mentorship')),
    title TEXT NOT NULL,
    description TEXT,
    career_cluster TEXT,
    date DATE NOT NULL,
    facilitator TEXT,
    max_participants INTEGER,
    is_completed BOOLEAN DEFAULT false,
    created_by UUID REFERENCES profiles(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_career_exploration_date ON career_exploration_activities(tenant_id, date DESC);

COMMENT ON TABLE career_exploration_activities IS 'JSS career exploration activities and events';

CREATE TABLE IF NOT EXISTS student_career_interests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    career_cluster TEXT NOT NULL,
    interest_level TEXT CHECK (interest_level IN ('high', 'medium', 'low')),
    discovered_through TEXT, -- activity, assessment, self
    notes TEXT,
    recorded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_student_career_interests_student ON student_career_interests(tenant_id, student_id);

COMMENT ON TABLE student_career_interests IS 'Student career interest tracking';

-- ============================================================================
-- JSS: BECE Prep (Basic Education Certificate Examination)
-- ============================================================================

CREATE TABLE IF NOT EXISTS bece_prep_modules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    subject TEXT NOT NULL,
    topic TEXT NOT NULL,
    learning_objectives TEXT[],
    content JSONB,
    practice_questions JSONB,
    past_paper_references JSONB,
    difficulty_level TEXT DEFAULT 'medium',
    is_active BOOLEAN DEFAULT true,
    sequence_order INTEGER,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bece_prep_modules_subject ON bece_prep_modules(tenant_id, subject);

COMMENT ON TABLE bece_prep_modules IS 'BECE exam preparation learning modules';

-- ============================================================================
-- SECONDARY: Form Streaming / Rankings
-- ============================================================================

CREATE TABLE IF NOT EXISTS form_ranking_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    academic_year_id UUID REFERENCES academic_years(id),
    term_id UUID REFERENCES terms(id),
    form_level INTEGER NOT NULL,
    stream_id UUID,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    total_marks NUMERIC(7,2),
    average_marks NUMERIC(5,2),
    rank_in_stream INTEGER,
    rank_in_form INTEGER,
    grade TEXT,
    remarks TEXT,
    calculated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_form_ranking_history_student ON form_ranking_history(tenant_id, student_id);
CREATE INDEX IF NOT EXISTS idx_form_ranking_history_term ON form_ranking_history(tenant_id, term_id);

COMMENT ON TABLE form_ranking_history IS 'Historical form/class rankings per term';

-- ============================================================================
-- SECONDARY: Prefect Board
-- ============================================================================

CREATE TABLE IF NOT EXISTS prefect_board (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    academic_year_id UUID NOT NULL REFERENCES academic_years(id),
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    position TEXT NOT NULL, -- Head Boy, Head Girl, Deputy, House Captain, etc.
    category TEXT CHECK (category IN ('school', 'house', 'class', 'department')),
    house_name TEXT, -- For house prefects
    responsibilities TEXT[],
    appointed_date DATE NOT NULL,
    end_date DATE,
    is_active BOOLEAN DEFAULT true,
    appointed_by UUID REFERENCES profiles(id),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(academic_year_id, student_id, position)
);

CREATE INDEX IF NOT EXISTS idx_prefect_board_year ON prefect_board(tenant_id, academic_year_id);
CREATE INDEX IF NOT EXISTS idx_prefect_board_active ON prefect_board(tenant_id) WHERE is_active = true;

COMMENT ON TABLE prefect_board IS 'Secondary school prefect appointments';

CREATE TABLE IF NOT EXISTS prefect_duty_roster (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    prefect_id UUID NOT NULL REFERENCES prefect_board(id) ON DELETE CASCADE,
    duty_date DATE NOT NULL,
    duty_type TEXT NOT NULL, -- assembly, dining, gate, dormitory, etc.
    time_slot TEXT, -- morning, afternoon, evening
    location TEXT,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_prefect_duty_roster_date ON prefect_duty_roster(tenant_id, duty_date);

COMMENT ON TABLE prefect_duty_roster IS 'Prefect duty assignments and schedule';

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================

ALTER TABLE activity_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE kcpe_prep_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE kcpe_student_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE jss_practical_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE jss_practical_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE career_exploration_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_career_interests ENABLE ROW LEVEL SECURITY;
ALTER TABLE bece_prep_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE form_ranking_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE prefect_board ENABLE ROW LEVEL SECURITY;
ALTER TABLE prefect_duty_roster ENABLE ROW LEVEL SECURITY;

-- RLS Policies (tenant isolation)
CREATE POLICY tenant_isolation_activity_assessments ON activity_assessments
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY tenant_isolation_kcpe_prep_modules ON kcpe_prep_modules
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY tenant_isolation_kcpe_student_progress ON kcpe_student_progress
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY tenant_isolation_jss_practical_assessments ON jss_practical_assessments
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY tenant_isolation_jss_practical_scores ON jss_practical_scores
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY tenant_isolation_career_exploration_activities ON career_exploration_activities
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY tenant_isolation_student_career_interests ON student_career_interests
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY tenant_isolation_bece_prep_modules ON bece_prep_modules
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY tenant_isolation_form_ranking_history ON form_ranking_history
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY tenant_isolation_prefect_board ON prefect_board
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY tenant_isolation_prefect_duty_roster ON prefect_duty_roster
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));
