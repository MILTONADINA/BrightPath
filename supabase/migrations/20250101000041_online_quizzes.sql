-- =====================================================
-- Migration #41: Online Quizzes (LMS Extension)
-- =====================================================
-- Description: Online quiz and testing system for e-learning
-- Tables: online_quizzes, quiz_questions, quiz_attempts
-- Version: 1.0
-- Date: 2025-01-17
-- =====================================================

-- Online Quizzes table
CREATE TABLE online_quizzes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    course_offering_id UUID REFERENCES course_offerings(id) ON DELETE CASCADE,
    class_id UUID REFERENCES classes(id) ON DELETE CASCADE,
    subject_id UUID REFERENCES subjects(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    quiz_type VARCHAR(50) DEFAULT 'graded' CHECK (quiz_type IN ('practice', 'graded', 'exam', 'survey')),
    total_marks DECIMAL(6, 2) NOT NULL CHECK (total_marks > 0),
    passing_marks DECIMAL(6, 2) CHECK (passing_marks >= 0 AND passing_marks <= total_marks),
    time_limit_minutes INTEGER CHECK (time_limit_minutes > 0),
    attempts_allowed INTEGER DEFAULT 1 CHECK (attempts_allowed > 0),
    randomize_questions BOOLEAN DEFAULT FALSE,
    show_correct_answers BOOLEAN DEFAULT FALSE,
    available_from TIMESTAMP WITH TIME ZONE NOT NULL,
    available_until TIMESTAMP WITH TIME ZONE NOT NULL,
    created_by UUID NOT NULL REFERENCES users(id),
    is_published BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    CHECK (available_until > available_from)
);

CREATE INDEX idx_online_quizzes_tenant ON online_quizzes(tenant_id);
CREATE INDEX idx_online_quizzes_org ON online_quizzes(organization_id);
CREATE INDEX idx_online_quizzes_course ON online_quizzes(course_offering_id);
CREATE INDEX idx_online_quizzes_class ON online_quizzes(class_id);
CREATE INDEX idx_online_quizzes_subject ON online_quizzes(subject_id);
CREATE INDEX idx_online_quizzes_availability ON online_quizzes(available_from, available_until);
CREATE INDEX idx_online_quizzes_published ON online_quizzes(tenant_id, is_published);

COMMENT ON TABLE online_quizzes IS 'Online assessments, quizzes, and tests';

-- Quiz Questions table
CREATE TABLE quiz_questions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    quiz_id UUID NOT NULL REFERENCES online_quizzes(id) ON DELETE CASCADE,
    question_type VARCHAR(50) NOT NULL CHECK (question_type IN ('multiple_choice', 'true_false', 'short_answer', 'essay', 'matching', 'fill_blank')),
    question_text TEXT NOT NULL,
    points DECIMAL(6, 2) NOT NULL CHECK (points > 0),
    options JSONB,
    correct_answer JSONB NOT NULL,
    explanation TEXT,
    display_order INTEGER NOT NULL,
    is_required BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_quiz_questions_quiz ON quiz_questions(quiz_id);
CREATE INDEX idx_quiz_questions_order ON quiz_questions(quiz_id, display_order);

COMMENT ON TABLE quiz_questions IS 'Individual questions within quizzes';
COMMENT ON COLUMN quiz_questions.options IS 'JSON array of options for MCQ: [{"id": "a", "text": "Option A"}, ...]';
COMMENT ON COLUMN quiz_questions.correct_answer IS 'JSON of correct answer(s): {"answer": "a"} or {"answers": ["a", "c"]}';

-- Quiz Attempts table
CREATE TABLE quiz_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    quiz_id UUID NOT NULL REFERENCES online_quizzes(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    attempt_number INTEGER NOT NULL CHECK (attempt_number > 0),
    started_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    submitted_at TIMESTAMP WITH TIME ZONE,
    status VARCHAR(50) DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted', 'auto_submitted', 'graded', 'abandoned')),
    score DECIMAL(6, 2) CHECK (score >= 0),
    percentage DECIMAL(5, 2) CHECK (percentage >= 0 AND percentage <= 100),
    passed BOOLEAN,
    time_spent_seconds INTEGER CHECK (time_spent_seconds >= 0),
    answers JSONB NOT NULL DEFAULT '[]'::jsonb,
    graded_by UUID REFERENCES users(id) ON DELETE SET NULL,
    graded_at TIMESTAMP WITH TIME ZONE,
    feedback TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(quiz_id, student_id, attempt_number)
);

CREATE INDEX idx_quiz_attempts_quiz ON quiz_attempts(quiz_id);
CREATE INDEX idx_quiz_attempts_student ON quiz_attempts(student_id);
CREATE INDEX idx_quiz_attempts_status ON quiz_attempts(status);
CREATE INDEX idx_quiz_attempts_student_quiz ON quiz_attempts(student_id, quiz_id);

COMMENT ON TABLE quiz_attempts IS 'Student attempts at quizzes with answers and scoring';
COMMENT ON COLUMN quiz_attempts.answers IS 'JSON array of answers: [{"question_id": "uuid", "answer": "value", "is_correct": true}]';

-- Auto-update triggers
CREATE TRIGGER update_online_quizzes_updated_at BEFORE UPDATE ON online_quizzes
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_quiz_questions_updated_at BEFORE UPDATE ON quiz_questions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_quiz_attempts_updated_at BEFORE UPDATE ON quiz_attempts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


