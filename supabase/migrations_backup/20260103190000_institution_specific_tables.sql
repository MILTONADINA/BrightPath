-- =====================================================
-- Migration: Institution-Specific Tables
-- =====================================================
-- Description: Tables for Pre-Primary, Primary, Junior Secondary, and Secondary institutions
-- Supports African education context (Kenya CBC, Nigeria 6-3-3-4, Ghana 6-3-4, South Africa CAPS)
-- Version: 1.0
-- Date: 2026-01-03
-- =====================================================

-- =====================================================
-- PRE-PRIMARY / KINDERGARTEN (ECD)
-- =====================================================

-- Developmental milestones definitions
CREATE TABLE IF NOT EXISTS developmental_milestones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    domain VARCHAR(100) NOT NULL CHECK (domain IN ('cognitive', 'language', 'physical_motor', 'social_emotional', 'self_help', 'creative')),
    milestone_name VARCHAR(255) NOT NULL,
    description TEXT,
    age_range_months_min INTEGER NOT NULL,
    age_range_months_max INTEGER NOT NULL,
    indicators TEXT[], -- Observable behaviors
    sort_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_developmental_milestones_tenant ON developmental_milestones(tenant_id);
CREATE INDEX IF NOT EXISTS idx_developmental_milestones_domain ON developmental_milestones(domain);

COMMENT ON TABLE developmental_milestones IS 'ECD developmental milestone definitions by domain and age';

-- Child milestone progress tracking
CREATE TABLE IF NOT EXISTS child_milestone_progress (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    milestone_id UUID NOT NULL REFERENCES developmental_milestones(id) ON DELETE CASCADE,
    status VARCHAR(50) NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'emerging', 'developing', 'achieved', 'exceeded')),
    observed_date DATE,
    notes TEXT,
    assessed_by UUID REFERENCES staff(id) ON DELETE SET NULL,
    evidence_url TEXT, -- Photo/video evidence
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(student_id, milestone_id)
);

CREATE INDEX IF NOT EXISTS idx_child_milestone_progress_student ON child_milestone_progress(student_id);
CREATE INDEX IF NOT EXISTS idx_child_milestone_progress_status ON child_milestone_progress(status);

COMMENT ON TABLE child_milestone_progress IS 'Individual child progress on developmental milestones';

-- Daily activity reports (for parents)
CREATE TABLE IF NOT EXISTS daily_activity_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    report_date DATE NOT NULL,
    mood VARCHAR(50) CHECK (mood IN ('happy', 'calm', 'tired', 'fussy', 'sick')),
    meals_eaten JSONB DEFAULT '[]', -- [{meal_type, ate_well, notes}]
    nap_duration_minutes INTEGER,
    nap_quality VARCHAR(50) CHECK (nap_quality IN ('slept_well', 'restless', 'no_nap', 'short_nap')),
    activities JSONB DEFAULT '[]', -- [{activity, participation_level, notes}]
    bathroom_notes TEXT,
    highlights TEXT, -- Best moment of the day
    areas_to_work_on TEXT,
    teacher_notes TEXT,
    created_by UUID REFERENCES staff(id) ON DELETE SET NULL,
    sent_to_parent BOOLEAN DEFAULT FALSE,
    sent_at TIMESTAMP WITH TIME ZONE,
    parent_acknowledged BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(student_id, report_date)
);

CREATE INDEX IF NOT EXISTS idx_daily_activity_reports_student ON daily_activity_reports(student_id);
CREATE INDEX IF NOT EXISTS idx_daily_activity_reports_date ON daily_activity_reports(report_date DESC);

COMMENT ON TABLE daily_activity_reports IS 'Daily ECD reports sent to parents';

-- Feeding schedules and logs
CREATE TABLE IF NOT EXISTS feeding_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    log_date DATE NOT NULL,
    meal_type VARCHAR(50) NOT NULL CHECK (meal_type IN ('breakfast', 'morning_snack', 'lunch', 'afternoon_snack', 'dinner')),
    meal_time TIME,
    ate_amount VARCHAR(50) CHECK (ate_amount IN ('all', 'most', 'some', 'little', 'none')),
    food_items TEXT,
    allergic_reaction BOOLEAN DEFAULT FALSE,
    reaction_notes TEXT,
    recorded_by UUID REFERENCES staff(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_feeding_logs_student ON feeding_logs(student_id);
CREATE INDEX IF NOT EXISTS idx_feeding_logs_date ON feeding_logs(log_date DESC);

COMMENT ON TABLE feeding_logs IS 'Child feeding and meal tracking';

-- Nap/rest logs
CREATE TABLE IF NOT EXISTS nap_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    log_date DATE NOT NULL,
    nap_start TIME NOT NULL,
    nap_end TIME,
    duration_minutes INTEGER,
    quality VARCHAR(50) CHECK (quality IN ('deep_sleep', 'light_sleep', 'restless', 'refused', 'woke_crying')),
    notes TEXT,
    recorded_by UUID REFERENCES staff(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_nap_logs_student ON nap_logs(student_id);
CREATE INDEX IF NOT EXISTS idx_nap_logs_date ON nap_logs(log_date DESC);

COMMENT ON TABLE nap_logs IS 'Child nap and rest time tracking';

-- Toilet training progress
CREATE TABLE IF NOT EXISTS toilet_training_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    log_date DATE NOT NULL,
    log_time TIME NOT NULL,
    type VARCHAR(50) NOT NULL CHECK (type IN ('pee', 'poop', 'both', 'attempt')),
    success BOOLEAN NOT NULL,
    location VARCHAR(50) CHECK (location IN ('toilet', 'potty', 'diaper', 'accident')),
    prompted BOOLEAN DEFAULT TRUE, -- Was child prompted or self-initiated
    notes TEXT,
    recorded_by UUID REFERENCES staff(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_toilet_training_student ON toilet_training_logs(student_id);
CREATE INDEX IF NOT EXISTS idx_toilet_training_date ON toilet_training_logs(log_date DESC);

COMMENT ON TABLE toilet_training_logs IS 'Toilet training progress tracking';

-- =====================================================
-- PRIMARY SCHOOL
-- =====================================================

-- Homework assignments
CREATE TABLE IF NOT EXISTS homework_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    class_id UUID REFERENCES classes(id) ON DELETE CASCADE,
    subject_id UUID REFERENCES subjects(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    instructions TEXT,
    assigned_date DATE NOT NULL DEFAULT CURRENT_DATE,
    due_date DATE NOT NULL,
    estimated_minutes INTEGER, -- Expected time to complete
    max_points INTEGER,
    attachments JSONB DEFAULT '[]',
    assigned_by UUID REFERENCES staff(id) ON DELETE SET NULL,
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('draft', 'active', 'closed', 'cancelled')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_homework_assignments_class ON homework_assignments(class_id);
CREATE INDEX IF NOT EXISTS idx_homework_assignments_due ON homework_assignments(due_date);

COMMENT ON TABLE homework_assignments IS 'Primary school homework tracking';

-- Homework submissions
CREATE TABLE IF NOT EXISTS homework_submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    homework_id UUID NOT NULL REFERENCES homework_assignments(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    submitted_at TIMESTAMP WITH TIME ZONE,
    submission_notes TEXT,
    attachments JSONB DEFAULT '[]',
    grade DECIMAL(5,2),
    feedback TEXT,
    graded_by UUID REFERENCES staff(id) ON DELETE SET NULL,
    graded_at TIMESTAMP WITH TIME ZONE,
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'submitted', 'late', 'graded', 'returned')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(homework_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_homework_submissions_student ON homework_submissions(student_id);
CREATE INDEX IF NOT EXISTS idx_homework_submissions_status ON homework_submissions(status);

COMMENT ON TABLE homework_submissions IS 'Student homework submission tracking';

-- Reading levels (literacy tracking)
CREATE TABLE IF NOT EXISTS reading_levels (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    assessment_date DATE NOT NULL,
    reading_level VARCHAR(100) NOT NULL, -- e.g., "Level A", "Grade 2", "Emerging Reader"
    fluency_wpm INTEGER, -- Words per minute
    accuracy_percent DECIMAL(5,2),
    comprehension_score DECIMAL(5,2),
    assessment_type VARCHAR(100), -- Running record, benchmark, etc.
    notes TEXT,
    assessed_by UUID REFERENCES staff(id) ON DELETE SET NULL,
    next_target_level VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_reading_levels_student ON reading_levels(student_id);
CREATE INDEX IF NOT EXISTS idx_reading_levels_date ON reading_levels(assessment_date DESC);

COMMENT ON TABLE reading_levels IS 'Student literacy and reading level tracking';

-- Student prefects/leadership
CREATE TABLE IF NOT EXISTS student_prefects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    academic_year_id UUID REFERENCES academic_years(id) ON DELETE CASCADE,
    position VARCHAR(100) NOT NULL, -- Head Boy, Head Girl, Class Captain, etc.
    level VARCHAR(50) CHECK (level IN ('school', 'class', 'house', 'club')),
    house_id UUID REFERENCES houses(id) ON DELETE SET NULL,
    appointed_date DATE NOT NULL,
    end_date DATE,
    duties TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    appointed_by UUID REFERENCES staff(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_student_prefects_student ON student_prefects(student_id);
CREATE INDEX IF NOT EXISTS idx_student_prefects_active ON student_prefects(is_active) WHERE is_active = TRUE;

COMMENT ON TABLE student_prefects IS 'Student leadership positions (prefects, captains)';

-- Exam preparation modules (KCPE, BECE, etc.)
CREATE TABLE IF NOT EXISTS exam_prep_modules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    exam_name VARCHAR(100) NOT NULL, -- KCPE, BECE, Common Entrance, etc.
    subject_id UUID REFERENCES subjects(id) ON DELETE SET NULL,
    topic VARCHAR(255) NOT NULL,
    subtopic VARCHAR(255),
    content TEXT,
    resources JSONB DEFAULT '[]', -- {type, url, title}
    difficulty VARCHAR(50) CHECK (difficulty IN ('easy', 'medium', 'hard', 'past_paper')),
    year_applicable INTEGER,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_exam_prep_modules_exam ON exam_prep_modules(exam_name);
CREATE INDEX IF NOT EXISTS idx_exam_prep_modules_subject ON exam_prep_modules(subject_id);

COMMENT ON TABLE exam_prep_modules IS 'Exit exam preparation content (KCPE, BECE, etc.)';

-- =====================================================
-- JUNIOR SECONDARY SCHOOL
-- =====================================================

-- Subject pathways/streaming
CREATE TABLE IF NOT EXISTS subject_pathways (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    pathway_name VARCHAR(100) NOT NULL, -- Sciences, Arts, Technical, Business
    description TEXT,
    compulsory_subjects UUID[], -- Array of subject IDs
    elective_groups JSONB DEFAULT '[]', -- [{group_name, min_select, max_select, subjects: []}]
    min_subjects INTEGER DEFAULT 8,
    max_subjects INTEGER DEFAULT 12,
    grade_levels INTEGER[], -- Which grades can choose this pathway
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_subject_pathways_tenant ON subject_pathways(tenant_id);

COMMENT ON TABLE subject_pathways IS 'Subject combination pathways for streaming';

-- Student pathway selections
CREATE TABLE IF NOT EXISTS student_pathway_selections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    pathway_id UUID NOT NULL REFERENCES subject_pathways(id) ON DELETE CASCADE,
    academic_year_id UUID REFERENCES academic_years(id) ON DELETE CASCADE,
    selected_subjects UUID[], -- Subject IDs selected
    selection_date DATE NOT NULL DEFAULT CURRENT_DATE,
    approved BOOLEAN DEFAULT FALSE,
    approved_by UUID REFERENCES staff(id) ON DELETE SET NULL,
    approved_at TIMESTAMP WITH TIME ZONE,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(student_id, academic_year_id)
);

CREATE INDEX IF NOT EXISTS idx_student_pathway_selections_student ON student_pathway_selections(student_id);

COMMENT ON TABLE student_pathway_selections IS 'Student subject pathway selections';

-- Practical assessments
CREATE TABLE IF NOT EXISTS practical_assessments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    class_id UUID REFERENCES classes(id) ON DELETE CASCADE,
    subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    assessment_type VARCHAR(100) CHECK (assessment_type IN ('lab_work', 'project', 'field_work', 'demonstration', 'portfolio', 'practical_exam')),
    description TEXT,
    rubric JSONB, -- Grading rubric
    max_score DECIMAL(5,2) NOT NULL,
    date_scheduled DATE,
    materials_required TEXT,
    safety_notes TEXT,
    created_by UUID REFERENCES staff(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_practical_assessments_class ON practical_assessments(class_id);
CREATE INDEX IF NOT EXISTS idx_practical_assessments_subject ON practical_assessments(subject_id);

COMMENT ON TABLE practical_assessments IS 'Practical/hands-on assessment definitions';

-- Practical assessment scores
CREATE TABLE IF NOT EXISTS practical_assessment_scores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    assessment_id UUID NOT NULL REFERENCES practical_assessments(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    score DECIMAL(5,2),
    rubric_scores JSONB, -- Individual rubric component scores
    comments TEXT,
    evidence_urls TEXT[], -- Photos, videos of work
    assessed_by UUID REFERENCES staff(id) ON DELETE SET NULL,
    assessed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(assessment_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_practical_assessment_scores_student ON practical_assessment_scores(student_id);

COMMENT ON TABLE practical_assessment_scores IS 'Student scores for practical assessments';

-- Student clubs and societies
CREATE TABLE IF NOT EXISTS student_clubs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    category VARCHAR(100) CHECK (category IN ('academic', 'sports', 'arts', 'service', 'religious', 'cultural', 'environmental', 'tech', 'other')),
    description TEXT,
    patron_id UUID REFERENCES staff(id) ON DELETE SET NULL,
    meeting_schedule TEXT,
    meeting_location VARCHAR(255),
    max_members INTEGER,
    requirements TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_student_clubs_tenant ON student_clubs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_student_clubs_category ON student_clubs(category);

COMMENT ON TABLE student_clubs IS 'School clubs and societies';

-- Club memberships
CREATE TABLE IF NOT EXISTS club_memberships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    club_id UUID NOT NULL REFERENCES student_clubs(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    academic_year_id UUID REFERENCES academic_years(id) ON DELETE CASCADE,
    role VARCHAR(100) DEFAULT 'member', -- member, secretary, treasurer, chairperson, vice_chair
    joined_date DATE NOT NULL DEFAULT CURRENT_DATE,
    left_date DATE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(club_id, student_id, academic_year_id)
);

CREATE INDEX IF NOT EXISTS idx_club_memberships_student ON club_memberships(student_id);
CREATE INDEX IF NOT EXISTS idx_club_memberships_club ON club_memberships(club_id);

COMMENT ON TABLE club_memberships IS 'Student club membership records';

-- =====================================================
-- SECONDARY SCHOOL
-- =====================================================

-- Subject combinations (Sciences, Arts, Commerce)
CREATE TABLE IF NOT EXISTS subject_combinations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    combination_code VARCHAR(50) NOT NULL, -- e.g., "SCI-A", "ARTS-B"
    combination_name VARCHAR(255) NOT NULL, -- e.g., "Sciences with Mathematics"
    stream VARCHAR(100) CHECK (stream IN ('sciences', 'arts', 'commerce', 'technical', 'humanities', 'general')),
    subjects UUID[] NOT NULL, -- Array of subject IDs
    requirements TEXT, -- Prerequisites
    career_paths TEXT, -- Related careers
    max_capacity INTEGER,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(tenant_id, combination_code)
);

CREATE INDEX IF NOT EXISTS idx_subject_combinations_tenant ON subject_combinations(tenant_id);
CREATE INDEX IF NOT EXISTS idx_subject_combinations_stream ON subject_combinations(stream);

COMMENT ON TABLE subject_combinations IS 'Secondary school subject combinations by stream';

-- Student subject combination enrollment
CREATE TABLE IF NOT EXISTS student_subject_combinations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    combination_id UUID NOT NULL REFERENCES subject_combinations(id) ON DELETE CASCADE,
    academic_year_id UUID REFERENCES academic_years(id) ON DELETE CASCADE,
    enrolled_date DATE NOT NULL DEFAULT CURRENT_DATE,
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('pending', 'active', 'transferred', 'completed')),
    change_reason TEXT,
    approved_by UUID REFERENCES staff(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(student_id, academic_year_id)
);

CREATE INDEX IF NOT EXISTS idx_student_subject_combinations_student ON student_subject_combinations(student_id);

COMMENT ON TABLE student_subject_combinations IS 'Student enrollment in subject combinations';

-- Form streaming (class ranking)
CREATE TABLE IF NOT EXISTS form_streams (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    grade_level_id UUID REFERENCES grade_levels(id) ON DELETE CASCADE,
    academic_year_id UUID REFERENCES academic_years(id) ON DELETE CASCADE,
    stream_name VARCHAR(50) NOT NULL, -- A, B, C or Alpha, Beta, Gamma
    stream_type VARCHAR(50) CHECK (stream_type IN ('academic_rank', 'subject_based', 'random', 'mixed')),
    description TEXT,
    class_teacher_id UUID REFERENCES staff(id) ON DELETE SET NULL,
    max_capacity INTEGER,
    current_count INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(grade_level_id, academic_year_id, stream_name)
);

CREATE INDEX IF NOT EXISTS idx_form_streams_grade ON form_streams(grade_level_id);

COMMENT ON TABLE form_streams IS 'Form/class streaming configuration';

-- University applications tracking
CREATE TABLE IF NOT EXISTS university_applications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    university_name VARCHAR(255) NOT NULL,
    country VARCHAR(100),
    program_applied VARCHAR(255) NOT NULL,
    application_type VARCHAR(100) CHECK (application_type IN ('regular', 'early_decision', 'early_action', 'rolling', 'jaab', 'kuccps', 'direct')),
    application_date DATE,
    deadline DATE,
    status VARCHAR(50) DEFAULT 'preparing' CHECK (status IN ('preparing', 'submitted', 'under_review', 'accepted', 'rejected', 'waitlisted', 'deferred', 'enrolled', 'declined')),
    offer_type VARCHAR(50) CHECK (offer_type IN ('unconditional', 'conditional', 'scholarship')),
    scholarship_amount DECIMAL(12,2),
    documents_submitted JSONB DEFAULT '[]', -- {doc_type, submitted_at}
    notes TEXT,
    counselor_id UUID REFERENCES staff(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_university_applications_student ON university_applications(student_id);
CREATE INDEX IF NOT EXISTS idx_university_applications_status ON university_applications(status);

COMMENT ON TABLE university_applications IS 'University/college application tracking';

-- Career assessments and counseling
CREATE TABLE IF NOT EXISTS career_assessments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    assessment_date DATE NOT NULL,
    assessment_type VARCHAR(100) NOT NULL, -- aptitude, interest, personality, holland_code
    results JSONB NOT NULL, -- Assessment results
    recommended_careers TEXT[],
    recommended_subjects TEXT[],
    strengths TEXT[],
    areas_for_development TEXT[],
    counselor_notes TEXT,
    assessed_by UUID REFERENCES staff(id) ON DELETE SET NULL,
    follow_up_date DATE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_career_assessments_student ON career_assessments(student_id);
CREATE INDEX IF NOT EXISTS idx_career_assessments_date ON career_assessments(assessment_date DESC);

COMMENT ON TABLE career_assessments IS 'Student career guidance assessments';

-- =====================================================
-- AUTO-UPDATE TRIGGERS
-- =====================================================

-- Create triggers for updated_at
DO $$
DECLARE
    t TEXT;
BEGIN
    FOR t IN SELECT unnest(ARRAY[
        'developmental_milestones', 'child_milestone_progress', 'daily_activity_reports',
        'homework_assignments', 'homework_submissions', 'student_prefects', 'exam_prep_modules',
        'subject_pathways', 'student_pathway_selections', 'practical_assessments', 'practical_assessment_scores',
        'student_clubs', 'subject_combinations', 'student_subject_combinations', 'form_streams',
        'university_applications'
    ])
    LOOP
        EXECUTE format('
            DROP TRIGGER IF EXISTS update_%s_updated_at ON %I;
            CREATE TRIGGER update_%s_updated_at 
            BEFORE UPDATE ON %I
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
        ', t, t, t, t);
    END LOOP;
END $$;

-- =====================================================
-- RLS POLICIES (basic tenant isolation)
-- =====================================================

-- Enable RLS on all new tables
DO $$
DECLARE
    t TEXT;
BEGIN
    FOR t IN SELECT unnest(ARRAY[
        'developmental_milestones', 'child_milestone_progress', 'daily_activity_reports',
        'feeding_logs', 'nap_logs', 'toilet_training_logs',
        'homework_assignments', 'homework_submissions', 'reading_levels', 'student_prefects', 'exam_prep_modules',
        'subject_pathways', 'student_pathway_selections', 'practical_assessments', 'practical_assessment_scores',
        'student_clubs', 'club_memberships',
        'subject_combinations', 'student_subject_combinations', 'form_streams',
        'university_applications', 'career_assessments'
    ])
    LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', t);
        
        -- Create basic tenant isolation policy
        EXECUTE format('
            DROP POLICY IF EXISTS %s_tenant_isolation ON %I;
            CREATE POLICY %s_tenant_isolation ON %I
            FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));
        ', t, t, t, t);
    END LOOP;
END $$;
