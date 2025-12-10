-- =====================================================
-- Assignment Submission System Migration
-- =====================================================
-- This migration creates tables for a complete assignment
-- submission workflow including:
-- - assignments: Teacher-created homework/classwork
-- - assignment_submissions: Student submissions
-- - assignment_files: File attachments for both
-- =====================================================

-- Create assignment status enum
CREATE TYPE "public"."assignment_status" AS ENUM (
    'draft',
    'published',
    'closed',
    'archived'
);

-- Create submission status enum  
CREATE TYPE "public"."submission_status" AS ENUM (
    'not_started',
    'in_progress',
    'submitted',
    'late',
    'graded',
    'returned'
);

-- Create assignment type enum
CREATE TYPE "public"."assignment_type" AS ENUM (
    'homework',
    'classwork',
    'project',
    'essay',
    'presentation',
    'lab_report',
    'other'
);

-- =====================================================
-- Assignments Table
-- =====================================================
CREATE TABLE IF NOT EXISTS "public"."assignments" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL,
    "tenant_id" uuid NOT NULL,
    "school_id" uuid NOT NULL,
    "course_id" uuid NOT NULL,
    "class_section_id" uuid NOT NULL,
    "term_id" uuid NOT NULL,
    "created_by" uuid NOT NULL,
    
    -- Assignment details
    "title" text NOT NULL,
    "description" text,
    "instructions" text,
    "assignment_type" "public"."assignment_type" DEFAULT 'homework'::"public"."assignment_type" NOT NULL,
    
    -- Dates
    "assigned_date" date NOT NULL DEFAULT CURRENT_DATE,
    "due_date" timestamp with time zone NOT NULL,
    "close_date" timestamp with time zone,
    
    -- Grading
    "total_points" numeric DEFAULT 100,
    "passing_points" numeric DEFAULT 40,
    "weight" numeric DEFAULT 1,
    
    -- Settings
    "allow_late_submission" boolean DEFAULT true,
    "late_penalty_percent" numeric DEFAULT 0,
    "max_late_days" integer DEFAULT 7,
    "allow_resubmission" boolean DEFAULT false,
    "max_resubmissions" integer DEFAULT 1,
    "require_file_upload" boolean DEFAULT false,
    "require_text_entry" boolean DEFAULT false,
    
    -- File settings
    "allowed_file_types" text[] DEFAULT ARRAY['pdf', 'doc', 'docx', 'jpg', 'jpeg', 'png'],
    "max_file_size_mb" integer DEFAULT 10,
    "max_files" integer DEFAULT 5,
    
    -- Status
    "status" "public"."assignment_status" DEFAULT 'draft'::"public"."assignment_status" NOT NULL,
    "published_at" timestamp with time zone,
    
    -- Timestamps
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    
    CONSTRAINT "assignments_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "public"."assignments" OWNER TO "postgres";

-- =====================================================
-- Assignment Files Table (for assignment attachments)
-- =====================================================
CREATE TABLE IF NOT EXISTS "public"."assignment_files" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL,
    "assignment_id" uuid NOT NULL,
    "tenant_id" uuid NOT NULL,
    
    "file_name" text NOT NULL,
    "file_type" text NOT NULL,
    "file_size" integer NOT NULL,
    "storage_path" text NOT NULL,
    "file_url" text,
    
    "uploaded_by" uuid NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    
    CONSTRAINT "assignment_files_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "public"."assignment_files" OWNER TO "postgres";

-- =====================================================
-- Assignment Submissions Table
-- =====================================================
CREATE TABLE IF NOT EXISTS "public"."assignment_submissions" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL,
    "tenant_id" uuid NOT NULL,
    "assignment_id" uuid NOT NULL,
    "student_id" uuid NOT NULL,
    
    -- Submission content
    "text_content" text,
    "submission_notes" text,
    
    -- Status tracking
    "status" "public"."submission_status" DEFAULT 'not_started'::"public"."submission_status" NOT NULL,
    "attempt_number" integer DEFAULT 1,
    
    -- Timestamps
    "started_at" timestamp with time zone,
    "submitted_at" timestamp with time zone,
    "is_late" boolean DEFAULT false,
    "late_minutes" integer DEFAULT 0,
    
    -- Grading
    "score" numeric,
    "grade" text,
    "feedback" text,
    "graded_by" uuid,
    "graded_at" timestamp with time zone,
    "returned_at" timestamp with time zone,
    
    -- For resubmissions
    "previous_submission_id" uuid,
    
    -- Timestamps
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    
    CONSTRAINT "assignment_submissions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "assignment_submissions_unique" UNIQUE ("assignment_id", "student_id", "attempt_number")
);

ALTER TABLE "public"."assignment_submissions" OWNER TO "postgres";

-- =====================================================
-- Submission Files Table (for student file uploads)
-- =====================================================
CREATE TABLE IF NOT EXISTS "public"."submission_files" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL,
    "submission_id" uuid NOT NULL,
    "tenant_id" uuid NOT NULL,
    
    "file_name" text NOT NULL,
    "file_type" text NOT NULL,
    "file_size" integer NOT NULL,
    "storage_path" text NOT NULL,
    "file_url" text,
    
    "uploaded_by" uuid NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    
    CONSTRAINT "submission_files_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "public"."submission_files" OWNER TO "postgres";

-- =====================================================
-- Foreign Key Constraints
-- =====================================================

-- Assignments foreign keys
ALTER TABLE "public"."assignments"
    ADD CONSTRAINT "fk_assignments_tenant" FOREIGN KEY ("tenant_id") 
    REFERENCES "public"."tenants"("id") ON DELETE CASCADE;

ALTER TABLE "public"."assignments"
    ADD CONSTRAINT "fk_assignments_school" FOREIGN KEY ("school_id") 
    REFERENCES "public"."schools"("id") ON DELETE CASCADE;

ALTER TABLE "public"."assignments"
    ADD CONSTRAINT "fk_assignments_course" FOREIGN KEY ("course_id") 
    REFERENCES "public"."courses"("id") ON DELETE CASCADE;

ALTER TABLE "public"."assignments"
    ADD CONSTRAINT "fk_assignments_class_section" FOREIGN KEY ("class_section_id") 
    REFERENCES "public"."class_sections"("id") ON DELETE CASCADE;

ALTER TABLE "public"."assignments"
    ADD CONSTRAINT "fk_assignments_term" FOREIGN KEY ("term_id") 
    REFERENCES "public"."terms"("id") ON DELETE CASCADE;

ALTER TABLE "public"."assignments"
    ADD CONSTRAINT "fk_assignments_created_by" FOREIGN KEY ("created_by") 
    REFERENCES "public"."profiles"("id") ON DELETE SET NULL;

-- Assignment files foreign keys
ALTER TABLE "public"."assignment_files"
    ADD CONSTRAINT "fk_assignment_files_assignment" FOREIGN KEY ("assignment_id") 
    REFERENCES "public"."assignments"("id") ON DELETE CASCADE;

ALTER TABLE "public"."assignment_files"
    ADD CONSTRAINT "fk_assignment_files_tenant" FOREIGN KEY ("tenant_id") 
    REFERENCES "public"."tenants"("id") ON DELETE CASCADE;

ALTER TABLE "public"."assignment_files"
    ADD CONSTRAINT "fk_assignment_files_uploaded_by" FOREIGN KEY ("uploaded_by") 
    REFERENCES "public"."profiles"("id") ON DELETE SET NULL;

-- Assignment submissions foreign keys
ALTER TABLE "public"."assignment_submissions"
    ADD CONSTRAINT "fk_submissions_tenant" FOREIGN KEY ("tenant_id") 
    REFERENCES "public"."tenants"("id") ON DELETE CASCADE;

ALTER TABLE "public"."assignment_submissions"
    ADD CONSTRAINT "fk_submissions_assignment" FOREIGN KEY ("assignment_id") 
    REFERENCES "public"."assignments"("id") ON DELETE CASCADE;

ALTER TABLE "public"."assignment_submissions"
    ADD CONSTRAINT "fk_submissions_student" FOREIGN KEY ("student_id") 
    REFERENCES "public"."students"("id") ON DELETE CASCADE;

ALTER TABLE "public"."assignment_submissions"
    ADD CONSTRAINT "fk_submissions_graded_by" FOREIGN KEY ("graded_by") 
    REFERENCES "public"."profiles"("id") ON DELETE SET NULL;

ALTER TABLE "public"."assignment_submissions"
    ADD CONSTRAINT "fk_submissions_previous" FOREIGN KEY ("previous_submission_id") 
    REFERENCES "public"."assignment_submissions"("id") ON DELETE SET NULL;

-- Submission files foreign keys
ALTER TABLE "public"."submission_files"
    ADD CONSTRAINT "fk_submission_files_submission" FOREIGN KEY ("submission_id") 
    REFERENCES "public"."assignment_submissions"("id") ON DELETE CASCADE;

ALTER TABLE "public"."submission_files"
    ADD CONSTRAINT "fk_submission_files_tenant" FOREIGN KEY ("tenant_id") 
    REFERENCES "public"."tenants"("id") ON DELETE CASCADE;

ALTER TABLE "public"."submission_files"
    ADD CONSTRAINT "fk_submission_files_uploaded_by" FOREIGN KEY ("uploaded_by") 
    REFERENCES "public"."profiles"("id") ON DELETE SET NULL;

-- =====================================================
-- Indexes for Performance
-- =====================================================

-- Assignments indexes
CREATE INDEX IF NOT EXISTS "idx_assignments_tenant" ON "public"."assignments" ("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_assignments_school" ON "public"."assignments" ("school_id");
CREATE INDEX IF NOT EXISTS "idx_assignments_course" ON "public"."assignments" ("course_id");
CREATE INDEX IF NOT EXISTS "idx_assignments_class_section" ON "public"."assignments" ("class_section_id");
CREATE INDEX IF NOT EXISTS "idx_assignments_term" ON "public"."assignments" ("term_id");
CREATE INDEX IF NOT EXISTS "idx_assignments_created_by" ON "public"."assignments" ("created_by");
CREATE INDEX IF NOT EXISTS "idx_assignments_status" ON "public"."assignments" ("status");
CREATE INDEX IF NOT EXISTS "idx_assignments_due_date" ON "public"."assignments" ("due_date");

-- Assignment files indexes
CREATE INDEX IF NOT EXISTS "idx_assignment_files_assignment" ON "public"."assignment_files" ("assignment_id");
CREATE INDEX IF NOT EXISTS "idx_assignment_files_tenant" ON "public"."assignment_files" ("tenant_id");

-- Submissions indexes
CREATE INDEX IF NOT EXISTS "idx_submissions_tenant" ON "public"."assignment_submissions" ("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_submissions_assignment" ON "public"."assignment_submissions" ("assignment_id");
CREATE INDEX IF NOT EXISTS "idx_submissions_student" ON "public"."assignment_submissions" ("student_id");
CREATE INDEX IF NOT EXISTS "idx_submissions_status" ON "public"."assignment_submissions" ("status");
CREATE INDEX IF NOT EXISTS "idx_submissions_submitted_at" ON "public"."assignment_submissions" ("submitted_at");

-- Submission files indexes
CREATE INDEX IF NOT EXISTS "idx_submission_files_submission" ON "public"."submission_files" ("submission_id");
CREATE INDEX IF NOT EXISTS "idx_submission_files_tenant" ON "public"."submission_files" ("tenant_id");

-- =====================================================
-- Row Level Security
-- =====================================================

-- Enable RLS on all tables
ALTER TABLE "public"."assignments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."assignment_files" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."assignment_submissions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."submission_files" ENABLE ROW LEVEL SECURITY;

-- Assignments RLS policies
CREATE POLICY "assignments_tenant_isolation" ON "public"."assignments"
    FOR ALL USING (
        tenant_id = current_tenant_id() OR 
        EXISTS (SELECT 1 FROM platform_admins WHERE user_id = auth.uid())
    );

CREATE POLICY "assignments_select_students" ON "public"."assignments"
    FOR SELECT USING (
        -- Students can view published assignments for their class
        status = 'published' AND
        EXISTS (
            SELECT 1 FROM enrollments e
            WHERE e.student_id IN (SELECT id FROM students WHERE profile_id = auth.uid())
            AND e.class_section_id = assignments.class_section_id
            AND e.status = 'active'
        )
    );

CREATE POLICY "assignments_insert_teachers" ON "public"."assignments"
    FOR INSERT WITH CHECK (
        -- Teachers can create assignments
        EXISTS (
            SELECT 1 FROM user_roles ur
            WHERE ur.user_id = auth.uid()
            AND ur.role IN ('teacher', 'hod', 'principal', 'admin', 'school_admin')
            AND ur.tenant_id = assignments.tenant_id
        )
    );

CREATE POLICY "assignments_update_owner" ON "public"."assignments"
    FOR UPDATE USING (
        created_by = auth.uid() OR
        EXISTS (
            SELECT 1 FROM user_roles ur
            WHERE ur.user_id = auth.uid()
            AND ur.role IN ('hod', 'principal', 'admin', 'school_admin')
            AND ur.tenant_id = assignments.tenant_id
        )
    );

CREATE POLICY "assignments_delete_owner" ON "public"."assignments"
    FOR DELETE USING (
        created_by = auth.uid() OR
        EXISTS (
            SELECT 1 FROM user_roles ur
            WHERE ur.user_id = auth.uid()
            AND ur.role IN ('principal', 'admin', 'school_admin')
            AND ur.tenant_id = assignments.tenant_id
        )
    );

-- Assignment files RLS policies
CREATE POLICY "assignment_files_tenant_isolation" ON "public"."assignment_files"
    FOR ALL USING (
        tenant_id = current_tenant_id() OR 
        EXISTS (SELECT 1 FROM platform_admins WHERE user_id = auth.uid())
    );

-- Assignment submissions RLS policies
CREATE POLICY "submissions_tenant_isolation" ON "public"."assignment_submissions"
    FOR ALL USING (
        tenant_id = current_tenant_id() OR 
        EXISTS (SELECT 1 FROM platform_admins WHERE user_id = auth.uid())
    );

CREATE POLICY "submissions_select_own" ON "public"."assignment_submissions"
    FOR SELECT USING (
        -- Students can view their own submissions
        student_id IN (SELECT id FROM students WHERE profile_id = auth.uid())
    );

CREATE POLICY "submissions_select_teachers" ON "public"."assignment_submissions"
    FOR SELECT USING (
        -- Teachers can view submissions for their assignments
        EXISTS (
            SELECT 1 FROM assignments a
            WHERE a.id = assignment_submissions.assignment_id
            AND (
                a.created_by = auth.uid() OR
                EXISTS (
                    SELECT 1 FROM user_roles ur
                    WHERE ur.user_id = auth.uid()
                    AND ur.role IN ('teacher', 'hod', 'principal', 'admin', 'school_admin', 'exam_officer')
                    AND ur.tenant_id = assignment_submissions.tenant_id
                )
            )
        )
    );

CREATE POLICY "submissions_insert_students" ON "public"."assignment_submissions"
    FOR INSERT WITH CHECK (
        -- Students can create submissions for their own assignments
        student_id IN (SELECT id FROM students WHERE profile_id = auth.uid())
    );

CREATE POLICY "submissions_update_own" ON "public"."assignment_submissions"
    FOR UPDATE USING (
        -- Students can update their own ungraded submissions
        (student_id IN (SELECT id FROM students WHERE profile_id = auth.uid()) AND status NOT IN ('graded', 'returned'))
        OR
        -- Teachers can update (grade) any submission
        EXISTS (
            SELECT 1 FROM assignments a
            WHERE a.id = assignment_submissions.assignment_id
            AND (
                a.created_by = auth.uid() OR
                EXISTS (
                    SELECT 1 FROM user_roles ur
                    WHERE ur.user_id = auth.uid()
                    AND ur.role IN ('teacher', 'hod', 'principal', 'admin', 'school_admin')
                    AND ur.tenant_id = assignment_submissions.tenant_id
                )
            )
        )
    );

-- Submission files RLS policies
CREATE POLICY "submission_files_tenant_isolation" ON "public"."submission_files"
    FOR ALL USING (
        tenant_id = current_tenant_id() OR 
        EXISTS (SELECT 1 FROM platform_admins WHERE user_id = auth.uid())
    );

-- =====================================================
-- Triggers for updated_at
-- =====================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER set_assignments_updated_at
    BEFORE UPDATE ON "public"."assignments"
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER set_assignment_submissions_updated_at
    BEFORE UPDATE ON "public"."assignment_submissions"
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- =====================================================
-- Helper Functions
-- =====================================================

-- Function to get assignment submission status for a student
CREATE OR REPLACE FUNCTION "public"."get_student_assignment_status"(
    "p_assignment_id" uuid,
    "p_student_id" uuid
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_submission RECORD;
    v_assignment RECORD;
BEGIN
    -- Get assignment details
    SELECT * INTO v_assignment FROM assignments WHERE id = p_assignment_id;
    
    IF NOT FOUND THEN
        RETURN jsonb_build_object('error', 'Assignment not found');
    END IF;
    
    -- Get latest submission
    SELECT * INTO v_submission 
    FROM assignment_submissions 
    WHERE assignment_id = p_assignment_id AND student_id = p_student_id
    ORDER BY attempt_number DESC
    LIMIT 1;
    
    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'status', 'not_started',
            'can_submit', v_assignment.status = 'published' AND (v_assignment.due_date > now() OR v_assignment.allow_late_submission),
            'is_overdue', v_assignment.due_date < now()
        );
    END IF;
    
    RETURN jsonb_build_object(
        'status', v_submission.status,
        'submission_id', v_submission.id,
        'submitted_at', v_submission.submitted_at,
        'score', v_submission.score,
        'grade', v_submission.grade,
        'feedback', v_submission.feedback,
        'is_late', v_submission.is_late,
        'attempt_number', v_submission.attempt_number,
        'can_resubmit', v_assignment.allow_resubmission AND v_submission.status = 'returned' AND v_submission.attempt_number < v_assignment.max_resubmissions
    );
END;
$$;

-- Function to submit an assignment
CREATE OR REPLACE FUNCTION "public"."submit_assignment"(
    "p_assignment_id" uuid,
    "p_student_id" uuid,
    "p_text_content" text DEFAULT NULL,
    "p_notes" text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_assignment RECORD;
    v_submission_id uuid;
    v_is_late boolean;
    v_late_minutes integer;
    v_tenant_id uuid;
BEGIN
    -- Get assignment
    SELECT * INTO v_assignment FROM assignments WHERE id = p_assignment_id;
    
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Assignment not found');
    END IF;
    
    IF v_assignment.status != 'published' THEN
        RETURN jsonb_build_object('success', false, 'error', 'Assignment is not open for submissions');
    END IF;
    
    -- Check if past due
    v_is_late := now() > v_assignment.due_date;
    v_late_minutes := CASE WHEN v_is_late 
        THEN EXTRACT(EPOCH FROM (now() - v_assignment.due_date)) / 60 
        ELSE 0 END::integer;
    
    -- Check if can submit late
    IF v_is_late AND NOT v_assignment.allow_late_submission THEN
        RETURN jsonb_build_object('success', false, 'error', 'Late submissions are not allowed');
    END IF;
    
    -- Check if past close date
    IF v_assignment.close_date IS NOT NULL AND now() > v_assignment.close_date THEN
        RETURN jsonb_build_object('success', false, 'error', 'Assignment is closed');
    END IF;
    
    -- Get tenant_id
    SELECT tenant_id INTO v_tenant_id FROM students WHERE id = p_student_id;
    
    -- Create or update submission
    INSERT INTO assignment_submissions (
        tenant_id, assignment_id, student_id, text_content, submission_notes,
        status, submitted_at, is_late, late_minutes, started_at
    )
    VALUES (
        v_tenant_id, p_assignment_id, p_student_id, p_text_content, p_notes,
        CASE WHEN v_is_late THEN 'late' ELSE 'submitted' END,
        now(), v_is_late, v_late_minutes, now()
    )
    ON CONFLICT (assignment_id, student_id, attempt_number)
    DO UPDATE SET
        text_content = EXCLUDED.text_content,
        submission_notes = EXCLUDED.submission_notes,
        status = EXCLUDED.status,
        submitted_at = now(),
        is_late = EXCLUDED.is_late,
        late_minutes = EXCLUDED.late_minutes,
        updated_at = now()
    RETURNING id INTO v_submission_id;
    
    RETURN jsonb_build_object(
        'success', true,
        'submission_id', v_submission_id,
        'is_late', v_is_late,
        'late_minutes', v_late_minutes
    );
END;
$$;

-- Function to grade a submission
CREATE OR REPLACE FUNCTION "public"."grade_submission"(
    "p_submission_id" uuid,
    "p_score" numeric,
    "p_grade" text DEFAULT NULL,
    "p_feedback" text DEFAULT NULL,
    "p_return_to_student" boolean DEFAULT true
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_grader_id uuid;
BEGIN
    v_grader_id := auth.uid();
    
    UPDATE assignment_submissions
    SET 
        score = p_score,
        grade = p_grade,
        feedback = p_feedback,
        graded_by = v_grader_id,
        graded_at = now(),
        status = CASE WHEN p_return_to_student THEN 'returned' ELSE 'graded' END,
        returned_at = CASE WHEN p_return_to_student THEN now() ELSE NULL END,
        updated_at = now()
    WHERE id = p_submission_id;
    
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Submission not found');
    END IF;
    
    RETURN jsonb_build_object('success', true, 'submission_id', p_submission_id);
END;
$$;

-- Grant permissions
GRANT ALL ON "public"."assignments" TO "authenticated";
GRANT ALL ON "public"."assignment_files" TO "authenticated";
GRANT ALL ON "public"."assignment_submissions" TO "authenticated";
GRANT ALL ON "public"."submission_files" TO "authenticated";
GRANT EXECUTE ON FUNCTION "public"."get_student_assignment_status" TO "authenticated";
GRANT EXECUTE ON FUNCTION "public"."submit_assignment" TO "authenticated";
GRANT EXECUTE ON FUNCTION "public"."grade_submission" TO "authenticated";
