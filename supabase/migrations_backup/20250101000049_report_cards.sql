-- =====================================================
-- Migration #49: Report Card System
-- =====================================================
-- Description: Term grade summaries and report card generation
-- Tables: term_grade_summaries, student_report_cards
-- Version: 1.0
-- Date: 2025-01-17
-- =====================================================

-- Term Grade Summaries table  
CREATE TABLE term_grade_summaries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    term_id UUID NOT NULL REFERENCES terms(id) ON DELETE CASCADE,
    total_score DECIMAL(6, 2) NOT NULL CHECK (total_score >= 0),
    total_possible DECIMAL(6, 2) DEFAULT 100 NOT NULL CHECK (total_possible > 0),
    percentage DECIMAL(5, 2) GENERATED ALWAYS AS ((total_score / total_possible) * 100) STORED,
    letter_grade VARCHAR(5),
    points DECIMAL(4, 2),
    class_position INTEGER,
    out_of INTEGER,
    teacher_comment TEXT,
    hod_comment TEXT,
    calculated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(student_id, subject_id, term_id)
);

CREATE INDEX idx_term_grade_summaries_tenant ON term_grade_summaries(tenant_id);
CREATE INDEX idx_term_grade_summaries_student ON term_grade_summaries(student_id);
CREATE INDEX idx_term_grade_summaries_term ON term_grade_summaries(term_id);
CREATE INDEX idx_term_grade_summaries_subject ON term_grade_summaries(subject_id);

COMMENT ON TABLE term_grade_summaries IS 'Aggregated subject grades per term with positions and comments';

-- Student Report Cards table
CREATE TABLE student_report_cards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    term_id UUID NOT NULL REFERENCES terms(id) ON DELETE CASCADE,
    class_id UUID NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    overall_mean_grade VARCHAR(5),
    overall_percentage DECIMAL(5, 2),
    class_position INTEGER,
    out_of INTEGER,
    total_possible_points DECIMAL(6, 2),
    total_earned_points DECIMAL(6, 2),
    principal_comment TEXT,
    class_teacher_comment TEXT,
    conduct_grade VARCHAR(5),
    attendance_summary JSONB,
    days_present INTEGER,
    days_absent INTEGER,
    days_total INTEGER,
    published_at TIMESTAMP WITH TIME ZONE,
    generated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    pdf_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(student_id, term_id)
);

CREATE INDEX idx_student_report_cards_tenant ON student_report_cards(tenant_id);
CREATE INDEX idx_student_report_cards_student ON student_report_cards(student_id);
CREATE INDEX idx_student_report_cards_term ON student_report_cards(term_id);
CREATE INDEX idx_student_report_cards_class ON student_report_cards(class_id);
CREATE INDEX idx_student_report_cards_published ON student_report_cards(tenant_id, published_at) WHERE published_at IS NOT NULL;

COMMENT ON TABLE student_report_cards IS 'Complete report card records with overall performance and comments';
COMMENT ON COLUMN student_report_cards.attendance_summary IS 'JSON: {present: 45, absent: 5, total: 50, percentage: 90}';

-- Auto-update triggers
CREATE TRIGGER update_term_grade_summaries_updated_at BEFORE UPDATE ON term_grade_summaries
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_student_report_cards_updated_at BEFORE UPDATE ON student_report_cards
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


