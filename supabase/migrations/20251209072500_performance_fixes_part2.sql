-- Performance Fixes Part 2: Comprehensive RLS Initplan Optimization
-- Replacing auth.uid() with (select auth.uid()) to prevent N+1 re-evaluation
-- Covering Assignments, Analytics, Enhanced Features, and User/System tables

-- =====================================================
-- 1. Assignments & Submissions
-- =====================================================

DROP POLICY IF EXISTS "assignments_tenant_isolation" ON "public"."assignments";
CREATE POLICY "assignments_tenant_isolation" ON "public"."assignments"
    FOR ALL USING (
        tenant_id = public.current_tenant_id() OR 
        EXISTS (SELECT 1 FROM platform_admins WHERE user_id = (select auth.uid()))
    );

DROP POLICY IF EXISTS "assignments_select_students" ON "public"."assignments";
CREATE POLICY "assignments_select_students" ON "public"."assignments"
    FOR SELECT USING (
        status = 'published' AND
        EXISTS (
            SELECT 1 FROM enrollments e
            WHERE e.student_id IN (SELECT id FROM students WHERE profile_id = (select auth.uid()))
            AND e.class_section_id = assignments.class_section_id
            AND e.status = 'active'
        )
    );

DROP POLICY IF EXISTS "assignments_insert_teachers" ON "public"."assignments";
CREATE POLICY "assignments_insert_teachers" ON "public"."assignments"
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM user_roles ur
            WHERE ur.user_id = (select auth.uid())
            AND ur.role IN ('teacher', 'hod', 'principal', 'admin', 'school_admin')
            AND ur.tenant_id = assignments.tenant_id
        )
    );

DROP POLICY IF EXISTS "assignments_update_owner" ON "public"."assignments";
CREATE POLICY "assignments_update_owner" ON "public"."assignments"
    FOR UPDATE USING (
        created_by = (select auth.uid()) OR
        EXISTS (
            SELECT 1 FROM user_roles ur
            WHERE ur.user_id = (select auth.uid())
            AND ur.role IN ('hod', 'principal', 'admin', 'school_admin')
            AND ur.tenant_id = assignments.tenant_id
        )
    );

DROP POLICY IF EXISTS "assignments_delete_owner" ON "public"."assignments";
CREATE POLICY "assignments_delete_owner" ON "public"."assignments"
    FOR DELETE USING (
        created_by = (select auth.uid()) OR
        EXISTS (
            SELECT 1 FROM user_roles ur
            WHERE ur.user_id = (select auth.uid())
            AND ur.role IN ('principal', 'admin', 'school_admin')
            AND ur.tenant_id = assignments.tenant_id
        )
    );

DROP POLICY IF EXISTS "assignment_files_tenant_isolation" ON "public"."assignment_files";
CREATE POLICY "assignment_files_tenant_isolation" ON "public"."assignment_files"
    FOR ALL USING (
        tenant_id = public.current_tenant_id() OR 
        EXISTS (SELECT 1 FROM platform_admins WHERE user_id = (select auth.uid()))
    );

DROP POLICY IF EXISTS "submissions_tenant_isolation" ON "public"."assignment_submissions";
CREATE POLICY "submissions_tenant_isolation" ON "public"."assignment_submissions"
    FOR ALL USING (
        tenant_id = public.current_tenant_id() OR 
        EXISTS (SELECT 1 FROM platform_admins WHERE user_id = (select auth.uid()))
    );

DROP POLICY IF EXISTS "submissions_select_own" ON "public"."assignment_submissions";
CREATE POLICY "submissions_select_own" ON "public"."assignment_submissions"
    FOR SELECT USING (
        student_id IN (SELECT id FROM students WHERE profile_id = (select auth.uid()))
    );

DROP POLICY IF EXISTS "submissions_select_teachers" ON "public"."assignment_submissions";
CREATE POLICY "submissions_select_teachers" ON "public"."assignment_submissions"
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM assignments a
            WHERE a.id = assignment_submissions.assignment_id
            AND (
                a.created_by = (select auth.uid()) OR
                EXISTS (
                    SELECT 1 FROM user_roles ur
                    WHERE ur.user_id = (select auth.uid())
                    AND ur.role IN ('teacher', 'hod', 'principal', 'admin', 'school_admin', 'exam_officer')
                    AND ur.tenant_id = assignment_submissions.tenant_id
                )
            )
        )
    );

DROP POLICY IF EXISTS "submissions_insert_students" ON "public"."assignment_submissions";
CREATE POLICY "submissions_insert_students" ON "public"."assignment_submissions"
    FOR INSERT WITH CHECK (
        student_id IN (SELECT id FROM students WHERE profile_id = (select auth.uid()))
    );

DROP POLICY IF EXISTS "submissions_update_own" ON "public"."assignment_submissions";
CREATE POLICY "submissions_update_own" ON "public"."assignment_submissions"
    FOR UPDATE USING (
        (student_id IN (SELECT id FROM students WHERE profile_id = (select auth.uid())) AND status NOT IN ('graded', 'returned'))
        OR
        EXISTS (
            SELECT 1 FROM assignments a
            WHERE a.id = assignment_submissions.assignment_id
            AND (
                a.created_by = (select auth.uid()) OR
                EXISTS (
                    SELECT 1 FROM user_roles ur
                    WHERE ur.user_id = (select auth.uid())
                    AND ur.role IN ('teacher', 'hod', 'principal', 'admin', 'school_admin')
                    AND ur.tenant_id = assignment_submissions.tenant_id
                )
            )
        )
    );

DROP POLICY IF EXISTS "submission_files_tenant_isolation" ON "public"."submission_files";
CREATE POLICY "submission_files_tenant_isolation" ON "public"."submission_files"
    FOR ALL USING (
        tenant_id = public.current_tenant_id() OR 
        EXISTS (SELECT 1 FROM platform_admins WHERE user_id = (select auth.uid()))
    );

-- =====================================================
-- 2. Predictive Analytics & ML
-- =====================================================

DROP POLICY IF EXISTS "risk_scores_staff_select" ON "public"."student_risk_scores";
CREATE POLICY "risk_scores_staff_select" ON "public"."student_risk_scores"
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.user_roles 
            WHERE user_id = (select auth.uid()) 
            AND role IN ('admin', 'platform_admin', 'teacher', 'principal')
            AND tenant_id = student_risk_scores.tenant_id
        )
    );

DROP POLICY IF EXISTS "risk_alerts_staff_select" ON "public"."risk_alerts";
CREATE POLICY "risk_alerts_staff_select" ON "public"."risk_alerts"
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.user_roles 
            WHERE user_id = (select auth.uid()) 
            AND role IN ('admin', 'platform_admin', 'teacher', 'principal')
            AND tenant_id = risk_alerts.tenant_id
        )
    );

DROP POLICY IF EXISTS "risk_alerts_staff_update" ON "public"."risk_alerts";
CREATE POLICY "risk_alerts_staff_update" ON "public"."risk_alerts"
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM public.user_roles 
            WHERE user_id = (select auth.uid()) 
            AND role IN ('admin', 'platform_admin', 'teacher', 'principal')
            AND tenant_id = risk_alerts.tenant_id
        )
    );

DROP POLICY IF EXISTS "grade_trends_staff_select" ON "public"."grade_trends";
CREATE POLICY "grade_trends_staff_select" ON "public"."grade_trends"
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.user_roles 
            WHERE user_id = (select auth.uid()) 
            AND role IN ('admin', 'platform_admin', 'teacher', 'principal')
            AND tenant_id = grade_trends.tenant_id
        )
        OR EXISTS (
            SELECT 1 FROM public.parent_student_links psl
            JOIN public.parents p ON p.id = psl.parent_id
            WHERE psl.student_id = grade_trends.student_id
            AND p.profile_id = (select auth.uid())
        )
    );

DROP POLICY IF EXISTS "attendance_patterns_staff_select" ON "public"."attendance_patterns";
CREATE POLICY "attendance_patterns_staff_select" ON "public"."attendance_patterns"
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.user_roles 
            WHERE user_id = (select auth.uid()) 
            AND role IN ('admin', 'platform_admin', 'teacher', 'principal')
            AND tenant_id = attendance_patterns.tenant_id
        )
    );

-- =====================================================
-- 3. Enhanced Features (Transport, Timetable, etc.)
-- =====================================================

DROP POLICY IF EXISTS "student_transport_parent_view" ON "public"."student_transport";
CREATE POLICY "student_transport_parent_view" ON "public"."student_transport"
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.parent_student_links psl
            JOIN public.parents p ON p.id = psl.parent_id
            WHERE psl.student_id = student_transport.student_id
            AND p.profile_id = (select auth.uid())
        )
    );

DROP POLICY IF EXISTS "timetable_conflicts_staff_access" ON "public"."timetable_conflicts";
CREATE POLICY "timetable_conflicts_staff_access" ON "public"."timetable_conflicts"
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.user_roles 
            WHERE user_id = (select auth.uid()) 
            AND role IN ('admin', 'platform_admin', 'teacher', 'principal')
            AND tenant_id = timetable_conflicts.tenant_id
        )
    );

DROP POLICY IF EXISTS "conversations_participant_access" ON "public"."parent_teacher_conversations";
CREATE POLICY "conversations_participant_access" ON "public"."parent_teacher_conversations"
    FOR ALL USING (parent_id = (select auth.uid()) OR teacher_id = (select auth.uid()));

DROP POLICY IF EXISTS "messages_participant_access" ON "public"."conversation_messages";
CREATE POLICY "messages_participant_access" ON "public"."conversation_messages"
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.parent_teacher_conversations c
            WHERE c.id = conversation_id 
            AND (c.parent_id = (select auth.uid()) OR c.teacher_id = (select auth.uid()))
        )
    );

DROP POLICY IF EXISTS "report_templates_access" ON "public"."report_templates";
CREATE POLICY "report_templates_access" ON "public"."report_templates"
    FOR SELECT USING (
        is_public = true 
        OR created_by = (select auth.uid())
        OR EXISTS (
            SELECT 1 FROM public.user_roles 
            WHERE user_id = (select auth.uid()) 
            AND role IN ('admin', 'platform_admin')
            AND tenant_id = report_templates.tenant_id
        )
    );

-- =====================================================
-- 4. User System Tables
-- =====================================================

DROP POLICY IF EXISTS "user_accessibility_preferences_user_isolation" ON "public"."user_accessibility_preferences";
CREATE POLICY "user_accessibility_preferences_user_isolation" ON "public"."user_accessibility_preferences" 
    USING (("user_id" = (select auth.uid())));

DROP POLICY IF EXISTS "user_identity_user_isolation" ON "public"."user_identity";
CREATE POLICY "user_identity_user_isolation" ON "public"."user_identity" 
    USING (("user_id" = (select auth.uid())));

DROP POLICY IF EXISTS "user_locale_preferences_user_isolation" ON "public"."user_locale_preferences";
CREATE POLICY "user_locale_preferences_user_isolation" ON "public"."user_locale_preferences" 
    USING (("user_id" = (select auth.uid())));

DROP POLICY IF EXISTS "user_mfa_user_isolation" ON "public"."user_mfa";
CREATE POLICY "user_mfa_user_isolation" ON "public"."user_mfa" 
    USING (("user_id" = (select auth.uid())));

DROP POLICY IF EXISTS "user_roles_own_access" ON "public"."user_roles";
CREATE POLICY "user_roles_own_access" ON "public"."user_roles" 
    USING (("user_id" = (select auth.uid())));

DROP POLICY IF EXISTS "user_schools_user_isolation" ON "public"."user_schools";
CREATE POLICY "user_schools_user_isolation" ON "public"."user_schools" 
    USING (("user_id" = (select auth.uid())));

DROP POLICY IF EXISTS "username_identities_user_access" ON "public"."username_identities";
CREATE POLICY "username_identities_user_access" ON "public"."username_identities" 
    USING (("user_id" = (select auth.uid())));

-- =====================================================
-- 5. WebAuthn, OTP, Invitations
-- =====================================================

DROP POLICY IF EXISTS "webauthn_challenges_own" ON "public"."webauthn_challenges";
CREATE POLICY "webauthn_challenges_own" ON "public"."webauthn_challenges"
    FOR ALL USING (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "webauthn_credentials_own" ON "public"."webauthn_credentials";
CREATE POLICY "webauthn_credentials_own" ON "public"."webauthn_credentials"
    FOR ALL USING (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "notifications_own" ON "public"."notifications";
CREATE POLICY "notifications_own" ON "public"."notifications"
    FOR ALL USING (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "email_otps_own_select" ON "public"."email_otps";
CREATE POLICY "email_otps_own_select" ON "public"."email_otps"
    FOR SELECT TO authenticated
    USING (email = (SELECT email FROM auth.users WHERE id = (select auth.uid())));

DROP POLICY IF EXISTS "invitations_admin_manage" ON "public"."invitations";
CREATE POLICY "invitations_admin_manage" ON "public"."invitations"
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.user_roles p
            WHERE p.user_id = (select auth.uid())
            AND p.tenant_id = invitations.tenant_id
            AND p.role IN ('admin', 'owner', 'principal', 'platform_admin')
        )
    );

-- =====================================================
-- 6. Missing Tables (Final)
-- =====================================================

DROP POLICY IF EXISTS "tenant_isolation_role_context" ON "public"."role_context";
CREATE POLICY "tenant_isolation_role_context" ON "public"."role_context"
    FOR ALL USING (tenant_id = (SELECT tenant_id FROM public.profiles WHERE id = (select auth.uid())));

DROP POLICY IF EXISTS "tenant_isolation_sensitive_action_log" ON "public"."sensitive_action_log";
CREATE POLICY "tenant_isolation_sensitive_action_log" ON "public"."sensitive_action_log"
    FOR ALL USING (tenant_id = (SELECT tenant_id FROM public.profiles WHERE id = (select auth.uid())));

DROP POLICY IF EXISTS "tenant_isolation_staff_assignments" ON "public"."staff_assignments";
CREATE POLICY "tenant_isolation_staff_assignments" ON "public"."staff_assignments"
    FOR ALL USING (tenant_id = (SELECT tenant_id FROM public.profiles WHERE id = (select auth.uid())));

DROP POLICY IF EXISTS "tenant_isolation_student_subject_enrollment" ON "public"."student_subject_enrollment";
CREATE POLICY "tenant_isolation_student_subject_enrollment" ON "public"."student_subject_enrollment"
    FOR ALL USING (tenant_id = (SELECT tenant_id FROM public.profiles WHERE id = (select auth.uid())));

DROP POLICY IF EXISTS "tenant_isolation_user_invitations_v2" ON "public"."user_invitations_v2";
CREATE POLICY "tenant_isolation_user_invitations_v2" ON "public"."user_invitations_v2"
    FOR ALL USING (tenant_id = (SELECT tenant_id FROM public.profiles WHERE id = (select auth.uid())));
