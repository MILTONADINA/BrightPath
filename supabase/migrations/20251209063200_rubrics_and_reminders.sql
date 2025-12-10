-- =====================================================
-- Grading Rubrics and Auto-Reminders System
-- =====================================================

-- =====================================================
-- GRADING RUBRICS
-- =====================================================

-- Drop existing partial table if it exists (from incomplete migration)
DROP TABLE IF EXISTS "public"."grading_rubrics" CASCADE;

-- Create rubric table - reusable grading rubrics
CREATE TABLE IF NOT EXISTS "public"."grading_rubrics" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "created_by" UUID NOT NULL REFERENCES "public"."profiles"("id"),
    
    "name" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "max_points" INTEGER NOT NULL DEFAULT 100,
    "is_template" BOOLEAN DEFAULT false,
    "is_active" BOOLEAN DEFAULT true,
    
    "created_at" TIMESTAMPTZ DEFAULT NOW(),
    "updated_at" TIMESTAMPTZ DEFAULT NOW()
);

-- Create rubric criteria table - individual criteria within a rubric
CREATE TABLE IF NOT EXISTS "public"."rubric_criteria" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "rubric_id" UUID NOT NULL REFERENCES "public"."grading_rubrics"("id") ON DELETE CASCADE,
    "tenant_id" UUID NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    
    "name" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "points" INTEGER NOT NULL,
    "sort_order" INTEGER DEFAULT 0,
    
    "created_at" TIMESTAMPTZ DEFAULT NOW()
);

-- Create rubric levels table - achievement levels for each criterion
CREATE TABLE IF NOT EXISTS "public"."rubric_levels" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "criteria_id" UUID NOT NULL REFERENCES "public"."rubric_criteria"("id") ON DELETE CASCADE,
    "tenant_id" UUID NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    
    "name" VARCHAR(100) NOT NULL, -- e.g., "Excellent", "Good", "Needs Improvement", "Poor"
    "description" TEXT, -- What this level looks like
    "points" INTEGER NOT NULL, -- Points awarded for this level
    "sort_order" INTEGER DEFAULT 0,
    
    "created_at" TIMESTAMPTZ DEFAULT NOW()
);

-- Link rubric to assignment
ALTER TABLE "public"."assignments" 
ADD COLUMN IF NOT EXISTS "rubric_id" UUID REFERENCES "public"."grading_rubrics"("id") ON DELETE SET NULL;

-- Store rubric scores per submission
CREATE TABLE IF NOT EXISTS "public"."submission_rubric_scores" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "submission_id" UUID NOT NULL REFERENCES "public"."assignment_submissions"("id") ON DELETE CASCADE,
    "criteria_id" UUID NOT NULL REFERENCES "public"."rubric_criteria"("id") ON DELETE CASCADE,
    "level_id" UUID REFERENCES "public"."rubric_levels"("id") ON DELETE SET NULL,
    "tenant_id" UUID NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    
    "points_awarded" INTEGER NOT NULL,
    "feedback" TEXT,
    
    "created_at" TIMESTAMPTZ DEFAULT NOW(),
    "updated_at" TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE("submission_id", "criteria_id")
);

-- =====================================================
-- AUTO-REMINDERS
-- =====================================================

-- Create reminder types enum
DO $$ BEGIN
    CREATE TYPE assignment_reminder_type AS ENUM (
        'before_due', -- X days before due date
        'after_due', -- X days after due date (for late submissions)
        'not_started', -- Student hasn't started
        'in_progress' -- Student has draft but not submitted
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Create assignment reminder rules table
CREATE TABLE IF NOT EXISTS "public"."assignment_reminder_rules" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "assignment_id" UUID NOT NULL REFERENCES "public"."assignments"("id") ON DELETE CASCADE,
    "tenant_id" UUID NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    
    "reminder_type" assignment_reminder_type NOT NULL,
    "days_offset" INTEGER NOT NULL, -- Days before/after due date
    "send_to_students" BOOLEAN DEFAULT true,
    "send_to_parents" BOOLEAN DEFAULT false,
    "message_template" TEXT, -- Custom message, or null for default
    "is_enabled" BOOLEAN DEFAULT true,
    
    "created_at" TIMESTAMPTZ DEFAULT NOW()
);

-- Track sent reminders to avoid duplicates
CREATE TABLE IF NOT EXISTS "public"."assignment_reminders_sent" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "rule_id" UUID NOT NULL REFERENCES "public"."assignment_reminder_rules"("id") ON DELETE CASCADE,
    "recipient_id" UUID NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
    "student_id" UUID NOT NULL REFERENCES "public"."students"("id") ON DELETE CASCADE,
    "tenant_id" UUID NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    
    "sent_at" TIMESTAMPTZ DEFAULT NOW(),
    "channel" VARCHAR(20) DEFAULT 'notification', -- notification, email, sms
    
    UNIQUE("rule_id", "recipient_id", "student_id")
);

-- =====================================================
-- INDEXES
-- =====================================================

CREATE INDEX IF NOT EXISTS "idx_grading_rubrics_tenant" ON "public"."grading_rubrics"("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_grading_rubrics_active" ON "public"."grading_rubrics"("is_active") WHERE "is_active" = true;

CREATE INDEX IF NOT EXISTS "idx_rubric_criteria_rubric" ON "public"."rubric_criteria"("rubric_id");
CREATE INDEX IF NOT EXISTS "idx_rubric_levels_criteria" ON "public"."rubric_levels"("criteria_id");

CREATE INDEX IF NOT EXISTS "idx_submission_rubric_scores_submission" ON "public"."submission_rubric_scores"("submission_id");
CREATE INDEX IF NOT EXISTS "idx_submission_rubric_scores_criteria" ON "public"."submission_rubric_scores"("criteria_id");

CREATE INDEX IF NOT EXISTS "idx_assignment_reminder_rules_assignment" ON "public"."assignment_reminder_rules"("assignment_id");
CREATE INDEX IF NOT EXISTS "idx_assignment_reminder_rules_enabled" ON "public"."assignment_reminder_rules"("is_enabled") WHERE "is_enabled" = true;

CREATE INDEX IF NOT EXISTS "idx_reminders_sent_rule" ON "public"."assignment_reminders_sent"("rule_id");
CREATE INDEX IF NOT EXISTS "idx_reminders_sent_student" ON "public"."assignment_reminders_sent"("student_id");

-- =====================================================
-- RLS POLICIES
-- =====================================================

ALTER TABLE "public"."grading_rubrics" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."rubric_criteria" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."rubric_levels" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."submission_rubric_scores" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."assignment_reminder_rules" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."assignment_reminders_sent" ENABLE ROW LEVEL SECURITY;

-- Grading Rubrics - Teachers can manage their school's rubrics
CREATE POLICY "rubrics_select_tenant" ON "public"."grading_rubrics"
    FOR SELECT TO authenticated
    USING ("tenant_id" IN (SELECT "tenant_id" FROM "public"."profiles" WHERE "id" = auth.uid()));

CREATE POLICY "rubrics_insert_teacher" ON "public"."grading_rubrics"
    FOR INSERT TO authenticated
    WITH CHECK (
        "tenant_id" IN (SELECT "tenant_id" FROM "public"."profiles" WHERE "id" = auth.uid())
        AND EXISTS (
            SELECT 1 FROM "public"."user_roles" ur
            WHERE ur."user_id" = auth.uid()
            AND ur."role" IN ('teacher', 'hod', 'principal', 'admin', 'school_admin', 'exam_officer')
        )
    );

CREATE POLICY "rubrics_update_owner" ON "public"."grading_rubrics"
    FOR UPDATE TO authenticated
    USING ("created_by" = auth.uid() OR EXISTS (
        SELECT 1 FROM "public"."user_roles" ur
        WHERE ur."user_id" = auth.uid()
        AND ur."role" IN ('hod', 'principal', 'admin', 'school_admin')
        AND ur."tenant_id" = "grading_rubrics"."tenant_id"
    ));

CREATE POLICY "rubrics_delete_owner" ON "public"."grading_rubrics"
    FOR DELETE TO authenticated
    USING ("created_by" = auth.uid() OR EXISTS (
        SELECT 1 FROM "public"."user_roles" ur
        WHERE ur."user_id" = auth.uid()
        AND ur."role" IN ('admin', 'school_admin')
        AND ur."tenant_id" = "grading_rubrics"."tenant_id"
    ));

-- Rubric Criteria - Same as parent rubric
CREATE POLICY "criteria_select" ON "public"."rubric_criteria"
    FOR SELECT TO authenticated
    USING ("tenant_id" IN (SELECT "tenant_id" FROM "public"."profiles" WHERE "id" = auth.uid()));

CREATE POLICY "criteria_manage" ON "public"."rubric_criteria"
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM "public"."grading_rubrics" gr
            WHERE gr."id" = "rubric_criteria"."rubric_id"
            AND (gr."created_by" = auth.uid() OR EXISTS (
                SELECT 1 FROM "public"."user_roles" ur
                WHERE ur."user_id" = auth.uid()
                AND ur."role" IN ('hod', 'principal', 'admin', 'school_admin')
                AND ur."tenant_id" = gr."tenant_id"
            ))
        )
    );

-- Rubric Levels - Same as parent criteria
CREATE POLICY "levels_select" ON "public"."rubric_levels"
    FOR SELECT TO authenticated
    USING ("tenant_id" IN (SELECT "tenant_id" FROM "public"."profiles" WHERE "id" = auth.uid()));

CREATE POLICY "levels_manage" ON "public"."rubric_levels"
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM "public"."rubric_criteria" rc
            JOIN "public"."grading_rubrics" gr ON gr."id" = rc."rubric_id"
            WHERE rc."id" = "rubric_levels"."criteria_id"
            AND (gr."created_by" = auth.uid() OR EXISTS (
                SELECT 1 FROM "public"."user_roles" ur
                WHERE ur."user_id" = auth.uid()
                AND ur."role" IN ('hod', 'principal', 'admin', 'school_admin')
                AND ur."tenant_id" = gr."tenant_id"
            ))
        )
    );

-- Submission Rubric Scores - Teachers can grade, students can view their own
CREATE POLICY "rubric_scores_select" ON "public"."submission_rubric_scores"
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM "public"."assignment_submissions" sub
            JOIN "public"."students" s ON s."id" = sub."student_id"
            WHERE sub."id" = "submission_rubric_scores"."submission_id"
            AND (
                s."profile_id" = auth.uid()
                OR EXISTS (
                    SELECT 1 FROM "public"."user_roles" ur
                    WHERE ur."user_id" = auth.uid()
                    AND ur."role" IN ('teacher', 'hod', 'principal', 'admin', 'school_admin', 'exam_officer')
                    AND ur."tenant_id" = sub."tenant_id"
                )
            )
        )
    );

CREATE POLICY "rubric_scores_manage" ON "public"."submission_rubric_scores"
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM "public"."assignment_submissions" sub
            JOIN "public"."assignments" a ON a."id" = sub."assignment_id"
            WHERE sub."id" = "submission_rubric_scores"."submission_id"
            AND (a."created_by" = auth.uid() OR EXISTS (
                SELECT 1 FROM "public"."user_roles" ur
                WHERE ur."user_id" = auth.uid()
                AND ur."role" IN ('hod', 'principal', 'admin', 'school_admin', 'exam_officer')
                AND ur."tenant_id" = sub."tenant_id"
            ))
        )
    );

-- Reminder Rules - Teachers can manage for their assignments
CREATE POLICY "reminder_rules_select" ON "public"."assignment_reminder_rules"
    FOR SELECT TO authenticated
    USING ("tenant_id" IN (SELECT "tenant_id" FROM "public"."profiles" WHERE "id" = auth.uid()));

CREATE POLICY "reminder_rules_manage" ON "public"."assignment_reminder_rules"
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM "public"."assignments" a
            WHERE a."id" = "assignment_reminder_rules"."assignment_id"
            AND a."created_by" = auth.uid()
        )
    );

-- Reminders Sent - Read only for admins
CREATE POLICY "reminders_sent_select" ON "public"."assignment_reminders_sent"
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM "public"."user_roles" ur
            WHERE ur."user_id" = auth.uid()
            AND ur."role" IN ('admin', 'school_admin')
            AND ur."tenant_id" = "assignment_reminders_sent"."tenant_id"
        )
    );

-- =====================================================
-- TRIGGERS
-- =====================================================

CREATE TRIGGER update_grading_rubrics_updated_at
    BEFORE UPDATE ON "public"."grading_rubrics"
    FOR EACH ROW
    EXECUTE FUNCTION "public"."update_updated_at_column"();

CREATE TRIGGER update_submission_rubric_scores_updated_at
    BEFORE UPDATE ON "public"."submission_rubric_scores"
    FOR EACH ROW
    EXECUTE FUNCTION "public"."update_updated_at_column"();

-- =====================================================
-- HELPER FUNCTIONS
-- =====================================================

-- Function to calculate total rubric score for a submission
CREATE OR REPLACE FUNCTION "public"."calculate_rubric_score"(p_submission_id UUID)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_total INTEGER;
BEGIN
    SELECT COALESCE(SUM("points_awarded"), 0)
    INTO v_total
    FROM "public"."submission_rubric_scores"
    WHERE "submission_id" = p_submission_id;
    
    RETURN v_total;
END;
$$;

-- Function to get pending reminders that need to be sent
CREATE OR REPLACE FUNCTION "public"."get_pending_assignment_reminders"()
RETURNS TABLE (
    rule_id UUID,
    assignment_id UUID,
    assignment_title TEXT,
    student_id UUID,
    student_profile_id UUID,
    student_name TEXT,
    parent_profile_id UUID,
    reminder_type assignment_reminder_type,
    message_template TEXT,
    send_to_students BOOLEAN,
    send_to_parents BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        r."id" as rule_id,
        a."id" as assignment_id,
        a."title"::TEXT as assignment_title,
        s."id" as student_id,
        s."profile_id" as student_profile_id,
        p."full_name"::TEXT as student_name,
        psl."parent_id" as parent_profile_id,
        r."reminder_type",
        r."message_template",
        r."send_to_students",
        r."send_to_parents"
    FROM "public"."assignment_reminder_rules" r
    JOIN "public"."assignments" a ON a."id" = r."assignment_id"
    JOIN "public"."enrollments" e ON e."class_section_id" = a."class_section_id" AND e."status" = 'active'
    JOIN "public"."students" s ON s."id" = e."student_id"
    JOIN "public"."profiles" p ON p."id" = s."profile_id"
    LEFT JOIN "public"."parent_student_links" psl ON psl."student_id" = s."id"
    LEFT JOIN "public"."assignment_submissions" sub ON sub."assignment_id" = a."id" AND sub."student_id" = s."id"
    WHERE r."is_enabled" = true
    AND a."status" = 'published'
    AND (
        -- Before due reminders
        (r."reminder_type" = 'before_due' AND a."due_date" - INTERVAL '1 day' * r."days_offset" <= NOW() AND a."due_date" > NOW())
        OR
        -- After due reminders (for late)
        (r."reminder_type" = 'after_due' AND a."due_date" + INTERVAL '1 day' * r."days_offset" <= NOW() AND a."allow_late_submission" = true)
        OR
        -- Not started reminders
        (r."reminder_type" = 'not_started' AND (sub."id" IS NULL OR sub."status" = 'not_started'))
        OR
        -- In progress reminders
        (r."reminder_type" = 'in_progress' AND sub."status" = 'in_progress')
    )
    AND (sub."status" IS NULL OR sub."status" NOT IN ('submitted', 'late', 'graded'))
    AND NOT EXISTS (
        SELECT 1 FROM "public"."assignment_reminders_sent" sent
        WHERE sent."rule_id" = r."id" AND sent."student_id" = s."id"
    );
END;
$$;

-- =====================================================
-- GRANTS
-- =====================================================

GRANT ALL ON "public"."grading_rubrics" TO authenticated;
GRANT ALL ON "public"."rubric_criteria" TO authenticated;
GRANT ALL ON "public"."rubric_levels" TO authenticated;
GRANT ALL ON "public"."submission_rubric_scores" TO authenticated;
GRANT ALL ON "public"."assignment_reminder_rules" TO authenticated;
GRANT ALL ON "public"."assignment_reminders_sent" TO authenticated;
GRANT EXECUTE ON FUNCTION "public"."calculate_rubric_score" TO authenticated;
GRANT EXECUTE ON FUNCTION "public"."get_pending_assignment_reminders" TO authenticated;
