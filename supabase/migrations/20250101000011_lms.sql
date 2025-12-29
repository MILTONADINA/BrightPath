-- =====================================================
-- BrightPath - Learning Management System (LMS) Tables
-- =====================================================
-- Description: Course materials, assignments, discussions for online learning
-- Version: 1.0
-- Date: 2025-01-01
-- =====================================================

-- =====================================================
-- LMS TABLES
-- =====================================================

-- Course Materials table
CREATE TABLE course_materials (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    course_id UUID REFERENCES courses(id) ON DELETE CASCADE, -- For tertiary
    subject_id UUID REFERENCES subjects(id) ON DELETE CASCADE, -- For K-12
    class_id UUID REFERENCES classes(id) ON DELETE CASCADE, -- For K-12
    material_type VARCHAR(50) NOT NULL 
        CHECK (material_type IN ('document', 'video', 'audio', 'link', 'presentation', 'ebook', 'interactive')),
    title VARCHAR(500) NOT NULL,
    description TEXT,
    file_url TEXT,
    external_url TEXT,
    file_size_bytes BIGINT,
    duration_seconds INTEGER,
    uploaded_by UUID NOT NULL REFERENCES users(id),
    visibility VARCHAR(50) DEFAULT 'students_only' 
        CHECK (visibility IN ('public', 'students_only', 'draft')),
    display_order INTEGER,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_course_materials_tenant ON course_materials(tenant_id);
CREATE INDEX idx_course_materials_course ON course_materials(course_id);
CREATE INDEX idx_course_materials_subject ON course_materials(subject_id, class_id);

-- LMS Assignments table
CREATE TABLE lms_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
    course_offering_id UUID REFERENCES course_offerings(id) ON DELETE CASCADE,
    subject_id UUID REFERENCES subjects(id) ON DELETE CASCADE,
    class_id UUID REFERENCES classes(id) ON DELETE CASCADE,
    title VARCHAR(500) NOT NULL,
    description TEXT NOT NULL,
    instructions TEXT,
    max_score DECIMAL(6, 2) DEFAULT 100,
    due_date TIMESTAMP WITH TIME ZONE,
    allow_late_submission BOOLEAN DEFAULT FALSE,
    late_penalty_percent DECIMAL(5, 2),
    created_by UUID NOT NULL REFERENCES users(id),
    is_published BOOLEAN DEFAULT FALSE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_lms_assignments_tenant ON lms_assignments(tenant_id);
CREATE INDEX idx_lms_assignments_course ON lms_assignments(course_id);
CREATE INDEX idx_lms_assignments_class ON lms_assignments(class_id);

-- Assignment Submissions table
CREATE TABLE assignment_submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    assignment_id UUID NOT NULL REFERENCES lms_assignments(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    submission_text TEXT,
    file_urls JSONB, -- Array of file URLs
    submitted_at TIMESTAMP WITH TIME ZONE,
    status VARCHAR(50) NOT NULL DEFAULT 'draft' 
        CHECK (status IN ('draft', 'submitted', 'graded', 'returned')),
    score DECIMAL(6, 2),
    feedback TEXT,
    graded_by UUID REFERENCES users(id),
    graded_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(assignment_id, student_id)
);

CREATE INDEX idx_assignment_submissions_assignment ON assignment_submissions(assignment_id);
CREATE INDEX idx_assignment_submissions_student ON assignment_submissions(student_id, status);

-- Discussion Forums table
CREATE TABLE discussion_forums (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
    subject_id UUID REFERENCES subjects(id) ON DELETE CASCADE,
    class_id UUID REFERENCES classes(id) ON DELETE CASCADE,
    title VARCHAR(500) NOT NULL,
    description TEXT,
    created_by UUID NOT NULL REFERENCES users(id),
    is_locked BOOLEAN DEFAULT FALSE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_discussion_forums_course ON discussion_forums(course_id);
CREATE INDEX idx_discussion_forums_class ON discussion_forums(class_id);

-- Forum Posts table
CREATE TABLE forum_posts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    forum_id UUID NOT NULL REFERENCES discussion_forums(id) ON DELETE CASCADE,
    parent_post_id UUID REFERENCES forum_posts(id) ON DELETE CASCADE,
    author_id UUID NOT NULL REFERENCES users(id),
    content TEXT NOT NULL,
    attachments JSONB,
    is_pinned BOOLEAN DEFAULT FALSE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_forum_posts_forum ON forum_posts(forum_id, created_at DESC);
CREATE INDEX idx_forum_posts_parent ON forum_posts(parent_post_id);
CREATE INDEX idx_forum_posts_author ON forum_posts(author_id);

-- Auto-update triggers
CREATE TRIGGER update_course_materials_updated_at BEFORE UPDATE ON course_materials
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_lms_assignments_updated_at BEFORE UPDATE ON lms_assignments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_assignment_submissions_updated_at BEFORE UPDATE ON assignment_submissions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_discussion_forums_updated_at BEFORE UPDATE ON discussion_forums
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_forum_posts_updated_at BEFORE UPDATE ON forum_posts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

COMMENT ON TABLE course_materials IS 'Learning materials (videos, documents, links)';
COMMENT ON TABLE lms_assignments IS 'Online assignments';
COMMENT ON TABLE assignment_submissions IS 'Student assignment submissions';
COMMENT ON TABLE discussion_forums IS 'Course discussion forums';
COMMENT ON TABLE forum_posts IS 'Posts in discussion forums';



