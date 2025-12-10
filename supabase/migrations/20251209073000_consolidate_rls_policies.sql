-- Performance & Security Fixes: Consolidate RLS Policies
-- Addresses 'multiple_permissive_policies' warnings and removes overly broad 'tenant_isolation' policies.

-- =====================================================
-- 1. Assignments
-- =====================================================

-- Drop existing policies
DROP POLICY IF EXISTS "assignments_tenant_isolation" ON "public"."assignments";
DROP POLICY IF EXISTS "assignments_select_students" ON "public"."assignments";
DROP POLICY IF EXISTS "assignments_insert_teachers" ON "public"."assignments";
DROP POLICY IF EXISTS "assignments_update_owner" ON "public"."assignments";
DROP POLICY IF EXISTS "assignments_delete_owner" ON "public"."assignments";

-- Consolidated SELECT Policy
CREATE POLICY "assignments_select" ON "public"."assignments"
    FOR SELECT USING (
        -- Option 1: Staff/Admin (Full view within tenant)
        EXISTS (
            SELECT 1 FROM user_roles ur
            WHERE ur.user_id = (select auth.uid())
            AND ur.role IN ('admin', 'school_admin', 'principal', 'hod', 'teacher')
            AND ur.tenant_id = assignments.tenant_id
        )
        OR
        -- Option 2: Platform Admin
        EXISTS (SELECT 1 FROM platform_admins WHERE user_id = (select auth.uid()))
        OR
        -- Option 3: Students (Published only, enrolled in class)
        (
            status = 'published' AND
            EXISTS (
                SELECT 1 FROM enrollments e
                WHERE e.student_id IN (SELECT id FROM students WHERE profile_id = (select auth.uid()))
                AND e.class_section_id = assignments.class_section_id
                AND e.status = 'active'
            )
        )
    );

-- Consolidated INSERT Policy
CREATE POLICY "assignments_insert" ON "public"."assignments"
    FOR INSERT WITH CHECK (
        -- Staff/Admin only
        EXISTS (
            SELECT 1 FROM user_roles ur
            WHERE ur.user_id = (select auth.uid())
            AND ur.role IN ('admin', 'school_admin', 'principal', 'hod', 'teacher')
            AND ur.tenant_id = assignments.tenant_id
        )
        OR
        EXISTS (SELECT 1 FROM platform_admins WHERE user_id = (select auth.uid()))
    );

-- Consolidated UPDATE Policy
CREATE POLICY "assignments_update" ON "public"."assignments"
    FOR UPDATE USING (
        -- Owner or Admin/School Admin/Principal
        (
            created_by = (select auth.uid()) OR
            EXISTS (
                SELECT 1 FROM user_roles ur
                WHERE ur.user_id = (select auth.uid())
                AND ur.role IN ('admin', 'school_admin', 'principal', 'hod')
                AND ur.tenant_id = assignments.tenant_id
            )
        )
        OR
        EXISTS (SELECT 1 FROM platform_admins WHERE user_id = (select auth.uid()))
    );

-- Consolidated DELETE Policy
CREATE POLICY "assignments_delete" ON "public"."assignments"
    FOR DELETE USING (
        -- Owner or Admin/School Admin/Principal
        (
            created_by = (select auth.uid()) OR
            EXISTS (
                SELECT 1 FROM user_roles ur
                WHERE ur.user_id = (select auth.uid())
                AND ur.role IN ('admin', 'school_admin', 'principal')
                AND ur.tenant_id = assignments.tenant_id
            )
        )
        OR
        EXISTS (SELECT 1 FROM platform_admins WHERE user_id = (select auth.uid()))
    );


-- =====================================================
-- 2. Assignment Files
-- =====================================================

DROP POLICY IF EXISTS "assignment_files_tenant_isolation" ON "public"."assignment_files";

CREATE POLICY "assignment_files_select" ON "public"."assignment_files"
    FOR SELECT USING (
        -- Access is derivative of assignment access, simplified for performance
        -- Staff/Admin in tenant
        EXISTS (
            SELECT 1 FROM user_roles ur
            WHERE ur.user_id = (select auth.uid())
            AND ur.role IN ('admin', 'school_admin', 'principal', 'hod', 'teacher')
            AND ur.tenant_id = assignment_files.tenant_id
        )
        OR
        -- Platform Admin
        EXISTS (SELECT 1 FROM platform_admins WHERE user_id = (select auth.uid()))
        OR
        -- Students (if they have access to the assignment)
        EXISTS (
           SELECT 1 FROM assignments a
           WHERE a.id = assignment_files.assignment_id
           AND a.status = 'published' 
           AND EXISTS (
                SELECT 1 FROM enrollments e
                WHERE e.student_id IN (SELECT id FROM students WHERE profile_id = (select auth.uid()))
                AND e.class_section_id = a.class_section_id
                AND e.status = 'active'
           )
        )
    );

CREATE POLICY "assignment_files_modify" ON "public"."assignment_files"
    FOR ALL USING (
        -- Staff/Admin only (Insert/Update/Delete)
        EXISTS (
            SELECT 1 FROM user_roles ur
            WHERE ur.user_id = (select auth.uid())
            AND ur.role IN ('admin', 'school_admin', 'principal', 'hod', 'teacher')
            AND ur.tenant_id = assignment_files.tenant_id
        )
        OR
        EXISTS (SELECT 1 FROM platform_admins WHERE user_id = (select auth.uid()))
    );


-- =====================================================
-- 3. Assignment Submissions
-- =====================================================

DROP POLICY IF EXISTS "submissions_tenant_isolation" ON "public"."assignment_submissions";
DROP POLICY IF EXISTS "submissions_select_own" ON "public"."assignment_submissions";
DROP POLICY IF EXISTS "submissions_select_teachers" ON "public"."assignment_submissions";
DROP POLICY IF EXISTS "submissions_insert_students" ON "public"."assignment_submissions";
DROP POLICY IF EXISTS "submissions_update_own" ON "public"."assignment_submissions";

-- Consolidated SELECT
CREATE POLICY "submissions_select" ON "public"."assignment_submissions"
    FOR SELECT USING (
        -- Option 1: Own submission (Student)
        student_id IN (SELECT id FROM students WHERE profile_id = (select auth.uid()))
        OR
        -- Option 2: Teacher/Admin/etc in the tenant
        EXISTS (
            SELECT 1 FROM user_roles ur
            WHERE ur.user_id = (select auth.uid())
            AND ur.role IN ('admin', 'school_admin', 'principal', 'hod', 'teacher', 'exam_officer')
            AND ur.tenant_id = assignment_submissions.tenant_id
        )
        OR
        -- Option 3: Platform Admin
        EXISTS (SELECT 1 FROM platform_admins WHERE user_id = (select auth.uid()))
    );

-- Consolidated INSERT
CREATE POLICY "submissions_insert" ON "public"."assignment_submissions"
    FOR INSERT WITH CHECK (
        -- Students (Own submission)
        student_id IN (SELECT id FROM students WHERE profile_id = (select auth.uid()))
        OR
        -- Platform Admin
        EXISTS (SELECT 1 FROM platform_admins WHERE user_id = (select auth.uid()))
    );

-- Consolidated UPDATE
CREATE POLICY "submissions_update" ON "public"."assignment_submissions"
    FOR UPDATE USING (
        -- Student: Update own, ungraded submission
        (
            student_id IN (SELECT id FROM students WHERE profile_id = (select auth.uid())) 
            AND status NOT IN ('graded', 'returned')
        )
        OR
        -- Teacher/Admin: Grade submissions
        EXISTS (
            SELECT 1 FROM user_roles ur
            WHERE ur.user_id = (select auth.uid())
            AND ur.role IN ('admin', 'school_admin', 'principal', 'hod', 'teacher')
            AND ur.tenant_id = assignment_submissions.tenant_id
        )
        OR
        EXISTS (SELECT 1 FROM platform_admins WHERE user_id = (select auth.uid()))
    );


-- =====================================================
-- 4. Submission Files
-- =====================================================
DROP POLICY IF EXISTS "submission_files_tenant_isolation" ON "public"."submission_files";

CREATE POLICY "submission_files_select" ON "public"."submission_files"
    FOR SELECT USING (
        -- Own file (via submission -> student -> profile)
        EXISTS (
            SELECT 1 FROM assignment_submissions s
            JOIN students st ON st.id = s.student_id
            WHERE s.id = submission_files.submission_id
            AND st.profile_id = (select auth.uid())
        )
        OR
        -- Staff/Admin in tenant
        EXISTS (
            SELECT 1 FROM user_roles ur
            WHERE ur.user_id = (select auth.uid())
            AND ur.role IN ('admin', 'school_admin', 'principal', 'hod', 'teacher', 'exam_officer')
            AND ur.tenant_id = submission_files.tenant_id
        )
        OR
        EXISTS (SELECT 1 FROM platform_admins WHERE user_id = (select auth.uid()))
    );

CREATE POLICY "submission_files_modify" ON "public"."submission_files"
    FOR ALL USING (
        -- Student: Manage own files (usually implicit via app logic, but good to strict here)
        EXISTS (
            SELECT 1 FROM assignment_submissions s
            JOIN students st ON st.id = s.student_id
            WHERE s.id = submission_files.submission_id
            AND st.profile_id = (select auth.uid())
            AND s.status NOT IN ('graded', 'returned')
        )
        OR
        EXISTS (SELECT 1 FROM platform_admins WHERE user_id = (select auth.uid()))
    );


-- =====================================================
-- 5. Predictive Analytics (Risk Scores, Alerts, Trends)
-- =====================================================

-- Risk Scores
DROP POLICY IF EXISTS "risk_scores_tenant_isolation" ON "public"."student_risk_scores";
DROP POLICY IF EXISTS "risk_scores_staff_select" ON "public"."student_risk_scores";

CREATE POLICY "risk_scores_select" ON "public"."student_risk_scores"
    FOR SELECT USING (
        -- Staff/Admin only
        EXISTS (
            SELECT 1 FROM user_roles ur
            WHERE ur.user_id = (select auth.uid()) 
            AND ur.role IN ('admin', 'platform_admin', 'teacher', 'principal')
            AND ur.tenant_id = student_risk_scores.tenant_id
        )
    );

-- Risk Alerts
DROP POLICY IF EXISTS "risk_alerts_tenant_isolation" ON "public"."risk_alerts";
DROP POLICY IF EXISTS "risk_alerts_staff_select" ON "public"."risk_alerts";
DROP POLICY IF EXISTS "risk_alerts_staff_update" ON "public"."risk_alerts";

CREATE POLICY "risk_alerts_select" ON "public"."risk_alerts"
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM user_roles ur
            WHERE ur.user_id = (select auth.uid()) 
            AND ur.role IN ('admin', 'platform_admin', 'teacher', 'principal')
            AND ur.tenant_id = risk_alerts.tenant_id
        )
    );

CREATE POLICY "risk_alerts_update" ON "public"."risk_alerts"
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM user_roles ur
            WHERE ur.user_id = (select auth.uid()) 
            AND ur.role IN ('admin', 'platform_admin', 'teacher', 'principal')
            AND ur.tenant_id = risk_alerts.tenant_id
        )
    );

-- Grade Trends
DROP POLICY IF EXISTS "grade_trends_tenant_isolation" ON "public"."grade_trends";
DROP POLICY IF EXISTS "grade_trends_staff_select" ON "public"."grade_trends";

CREATE POLICY "grade_trends_select" ON "public"."grade_trends"
    FOR SELECT USING (
         -- Staff/Admin
        EXISTS (
            SELECT 1 FROM user_roles ur
            WHERE ur.user_id = (select auth.uid()) 
            AND ur.role IN ('admin', 'platform_admin', 'teacher', 'principal')
            AND ur.tenant_id = grade_trends.tenant_id
        )
        OR 
        -- Parent (Own child)
        EXISTS (
            SELECT 1 FROM parent_student_links psl
            JOIN parents p ON p.id = psl.parent_id
            WHERE psl.student_id = grade_trends.student_id
            AND p.profile_id = (select auth.uid())
        )
    );

-- Attendance Patterns
DROP POLICY IF EXISTS "attendance_patterns_tenant_isolation" ON "public"."attendance_patterns";
DROP POLICY IF EXISTS "attendance_patterns_staff_select" ON "public"."attendance_patterns";

CREATE POLICY "attendance_patterns_select" ON "public"."attendance_patterns"
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM user_roles ur
            WHERE ur.user_id = (select auth.uid()) 
            AND ur.role IN ('admin', 'platform_admin', 'teacher', 'principal')
            AND ur.tenant_id = attendance_patterns.tenant_id
        )
    );

-- =====================================================
-- 6. Enhanced Features (Timetable, Transport, etc.)
-- =====================================================

-- Timetable Conflicts
DROP POLICY IF EXISTS "timetable_conflicts_tenant_isolation" ON "public"."timetable_conflicts";
DROP POLICY IF EXISTS "timetable_conflicts_staff_access" ON "public"."timetable_conflicts";

CREATE POLICY "timetable_conflicts_access" ON "public"."timetable_conflicts"
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM user_roles ur
            WHERE ur.user_id = (select auth.uid()) 
            AND ur.role IN ('admin', 'platform_admin', 'teacher', 'principal')
            AND ur.tenant_id = timetable_conflicts.tenant_id
        )
    );

-- Parent Teacher Conversations
DROP POLICY IF EXISTS "conversations_tenant_isolation" ON "public"."parent_teacher_conversations";
DROP POLICY IF EXISTS "conversations_participant_access" ON "public"."parent_teacher_conversations";

CREATE POLICY "conversations_access" ON "public"."parent_teacher_conversations"
    FOR ALL USING (
        parent_id = (select auth.uid()) 
        OR teacher_id = (select auth.uid())
        OR EXISTS (SELECT 1 FROM platform_admins WHERE user_id = (select auth.uid()))
    );

DROP POLICY IF EXISTS "messages_tenant_isolation" ON "public"."conversation_messages";
DROP POLICY IF EXISTS "messages_participant_access" ON "public"."conversation_messages";

CREATE POLICY "messages_access" ON "public"."conversation_messages"
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM parent_teacher_conversations c
            WHERE c.id = conversation_id 
            AND (c.parent_id = (select auth.uid()) OR c.teacher_id = (select auth.uid()))
        )
        OR EXISTS (SELECT 1 FROM platform_admins WHERE user_id = (select auth.uid()))
    );
