-- Performance Fixes Part 1: RLS Initplan Optimization
-- Replacing auth.uid() with (select auth.uid()) to prevent N+1 re-evaluation

-- =====================================================
-- 1. Grading Rubrics
-- =====================================================

DROP POLICY IF EXISTS "rubrics_select_tenant" ON "public"."grading_rubrics";
CREATE POLICY "rubrics_select_tenant" ON "public"."grading_rubrics"
    FOR SELECT TO authenticated
    USING ("tenant_id" IN (SELECT "tenant_id" FROM "public"."profiles" WHERE "id" = (select auth.uid())));

DROP POLICY IF EXISTS "rubrics_insert_teacher" ON "public"."grading_rubrics";
CREATE POLICY "rubrics_insert_teacher" ON "public"."grading_rubrics"
    FOR INSERT TO authenticated
    WITH CHECK (
        "tenant_id" IN (SELECT "tenant_id" FROM "public"."profiles" WHERE "id" = (select auth.uid()))
        AND EXISTS (
            SELECT 1 FROM "public"."user_roles" ur
            WHERE ur."user_id" = (select auth.uid())
            AND ur."role" IN ('teacher', 'hod', 'principal', 'admin', 'school_admin', 'exam_officer')
        )
    );

DROP POLICY IF EXISTS "rubrics_update_owner" ON "public"."grading_rubrics";
CREATE POLICY "rubrics_update_owner" ON "public"."grading_rubrics"
    FOR UPDATE TO authenticated
    USING ("created_by" = (select auth.uid()) OR EXISTS (
        SELECT 1 FROM "public"."user_roles" ur
        WHERE ur."user_id" = (select auth.uid())
        AND ur."role" IN ('hod', 'principal', 'admin', 'school_admin')
        AND ur."tenant_id" = "grading_rubrics"."tenant_id"
    ));

DROP POLICY IF EXISTS "rubrics_delete_owner" ON "public"."grading_rubrics";
CREATE POLICY "rubrics_delete_owner" ON "public"."grading_rubrics"
    FOR DELETE TO authenticated
    USING ("created_by" = (select auth.uid()) OR EXISTS (
        SELECT 1 FROM "public"."user_roles" ur
        WHERE ur."user_id" = (select auth.uid())
        AND ur."role" IN ('admin', 'school_admin')
        AND ur."tenant_id" = "grading_rubrics"."tenant_id"
    ));

-- =====================================================
-- 2. Rubric Criteria
-- =====================================================

DROP POLICY IF EXISTS "criteria_select" ON "public"."rubric_criteria";
CREATE POLICY "criteria_select" ON "public"."rubric_criteria"
    FOR SELECT TO authenticated
    USING ("tenant_id" IN (SELECT "tenant_id" FROM "public"."profiles" WHERE "id" = (select auth.uid())));

DROP POLICY IF EXISTS "criteria_manage" ON "public"."rubric_criteria";
CREATE POLICY "criteria_manage" ON "public"."rubric_criteria"
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM "public"."grading_rubrics" gr
            WHERE gr."id" = "rubric_criteria"."rubric_id"
            AND (gr."created_by" = (select auth.uid()) OR EXISTS (
                SELECT 1 FROM "public"."user_roles" ur
                WHERE ur."user_id" = (select auth.uid())
                AND ur."role" IN ('hod', 'principal', 'admin', 'school_admin')
                AND ur."tenant_id" = gr."tenant_id"
            ))
        )
    );

-- =====================================================
-- 3. Rubric Levels
-- =====================================================

DROP POLICY IF EXISTS "levels_select" ON "public"."rubric_levels";
CREATE POLICY "levels_select" ON "public"."rubric_levels"
    FOR SELECT TO authenticated
    USING ("tenant_id" IN (SELECT "tenant_id" FROM "public"."profiles" WHERE "id" = (select auth.uid())));

DROP POLICY IF EXISTS "levels_manage" ON "public"."rubric_levels";
CREATE POLICY "levels_manage" ON "public"."rubric_levels"
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM "public"."rubric_criteria" rc
            JOIN "public"."grading_rubrics" gr ON gr."id" = rc."rubric_id"
            WHERE rc."id" = "rubric_levels"."criteria_id"
            AND (gr."created_by" = (select auth.uid()) OR EXISTS (
                SELECT 1 FROM "public"."user_roles" ur
                WHERE ur."user_id" = (select auth.uid())
                AND ur."role" IN ('hod', 'principal', 'admin', 'school_admin')
                AND ur."tenant_id" = gr."tenant_id"
            ))
        )
    );

-- =====================================================
-- 4. Submission Rubric Scores
-- =====================================================

DROP POLICY IF EXISTS "rubric_scores_select" ON "public"."submission_rubric_scores";
CREATE POLICY "rubric_scores_select" ON "public"."submission_rubric_scores"
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM "public"."assignment_submissions" sub
            JOIN "public"."students" s ON s."id" = sub."student_id"
            WHERE sub."id" = "submission_rubric_scores"."submission_id"
            AND (
                s."profile_id" = (select auth.uid())
                OR EXISTS (
                    SELECT 1 FROM "public"."user_roles" ur
                    WHERE ur."user_id" = (select auth.uid())
                    AND ur."role" IN ('teacher', 'hod', 'principal', 'admin', 'school_admin', 'exam_officer')
                    AND ur."tenant_id" = sub."tenant_id"
                )
            )
        )
    );

DROP POLICY IF EXISTS "rubric_scores_manage" ON "public"."submission_rubric_scores";
CREATE POLICY "rubric_scores_manage" ON "public"."submission_rubric_scores"
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM "public"."assignment_submissions" sub
            JOIN "public"."assignments" a ON a."id" = sub."assignment_id"
            WHERE sub."id" = "submission_rubric_scores"."submission_id"
            AND (a."created_by" = (select auth.uid()) OR EXISTS (
                SELECT 1 FROM "public"."user_roles" ur
                WHERE ur."user_id" = (select auth.uid())
                AND ur."role" IN ('hod', 'principal', 'admin', 'school_admin', 'exam_officer')
                AND ur."tenant_id" = sub."tenant_id"
            ))
        )
    );

-- =====================================================
-- 5. Assignment Reminder Rules
-- =====================================================

DROP POLICY IF EXISTS "reminder_rules_select" ON "public"."assignment_reminder_rules";
CREATE POLICY "reminder_rules_select" ON "public"."assignment_reminder_rules"
    FOR SELECT TO authenticated
    USING ("tenant_id" IN (SELECT "tenant_id" FROM "public"."profiles" WHERE "id" = (select auth.uid())));

DROP POLICY IF EXISTS "reminder_rules_manage" ON "public"."assignment_reminder_rules";
CREATE POLICY "reminder_rules_manage" ON "public"."assignment_reminder_rules"
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM "public"."assignments" a
            WHERE a."id" = "assignment_reminder_rules"."assignment_id"
            AND a."created_by" = (select auth.uid())
        )
    );

-- =====================================================
-- 6. Assignment Reminders Sent
-- =====================================================

DROP POLICY IF EXISTS "reminders_sent_select" ON "public"."assignment_reminders_sent";
CREATE POLICY "reminders_sent_select" ON "public"."assignment_reminders_sent"
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM "public"."user_roles" ur
            WHERE ur."user_id" = (select auth.uid())
            AND ur."role" IN ('admin', 'school_admin')
            AND ur."tenant_id" = "assignment_reminders_sent"."tenant_id"
        )
    );

-- =====================================================
-- 7. Fee Reminder Rules
-- =====================================================

DROP POLICY IF EXISTS "fee_reminder_rules_admin_insert" ON "public"."fee_reminder_rules";
CREATE POLICY "fee_reminder_rules_admin_insert" ON "public"."fee_reminder_rules"
    FOR INSERT WITH CHECK (
        tenant_id = public.current_tenant_id() AND
        EXISTS (
            SELECT 1 FROM public.user_roles 
            WHERE user_id = (select auth.uid()) 
            AND role IN ('admin', 'platform_admin', 'finance')
            AND tenant_id = fee_reminder_rules.tenant_id
        )
    );

DROP POLICY IF EXISTS "fee_reminder_rules_admin_update" ON "public"."fee_reminder_rules";
CREATE POLICY "fee_reminder_rules_admin_update" ON "public"."fee_reminder_rules"
    FOR UPDATE USING (
        tenant_id = public.current_tenant_id() AND
        EXISTS (
            SELECT 1 FROM public.user_roles 
            WHERE user_id = (select auth.uid()) 
            AND role IN ('admin', 'platform_admin', 'finance')
            AND tenant_id = fee_reminder_rules.tenant_id
        )
    );

DROP POLICY IF EXISTS "fee_reminder_rules_admin_delete" ON "public"."fee_reminder_rules";
CREATE POLICY "fee_reminder_rules_admin_delete" ON "public"."fee_reminder_rules"
    FOR DELETE USING (
        tenant_id = public.current_tenant_id() AND
        EXISTS (
            SELECT 1 FROM public.user_roles 
            WHERE user_id = (select auth.uid()) 
            AND role IN ('admin', 'platform_admin')
            AND tenant_id = fee_reminder_rules.tenant_id
        )
    );

-- =====================================================
-- 8. Message Templates
-- =====================================================

DROP POLICY IF EXISTS "message_templates_admin_insert" ON "public"."message_templates";
CREATE POLICY "message_templates_admin_insert" ON "public"."message_templates"
    FOR INSERT WITH CHECK (
        tenant_id = public.current_tenant_id() AND
        EXISTS (
            SELECT 1 FROM public.user_roles 
            WHERE user_id = (select auth.uid()) 
            AND role IN ('admin', 'platform_admin')
            AND tenant_id = message_templates.tenant_id
        )
    );

DROP POLICY IF EXISTS "message_templates_admin_update" ON "public"."message_templates";
CREATE POLICY "message_templates_admin_update" ON "public"."message_templates"
    FOR UPDATE USING (
        tenant_id = public.current_tenant_id() AND
        EXISTS (
            SELECT 1 FROM public.user_roles 
            WHERE user_id = (select auth.uid()) 
            AND role IN ('admin', 'platform_admin')
            AND tenant_id = message_templates.tenant_id
        )
    );

-- =====================================================
-- 9. User Invitations
-- =====================================================

DROP POLICY IF EXISTS "user_invitations_admin_manage" ON "public"."user_invitations";
CREATE POLICY "user_invitations_admin_manage" ON "public"."user_invitations"
    FOR ALL USING (
        tenant_id IN (
            SELECT tenant_id FROM public.profiles 
            WHERE id = (select auth.uid()) 
            AND role IN ('admin', 'owner', 'principal', 'school_admin')
        )
    );

DROP POLICY IF EXISTS "user_invitations_self_view" ON "public"."user_invitations";
CREATE POLICY "user_invitations_self_view" ON "public"."user_invitations"
    FOR SELECT USING (
        email = (SELECT email FROM auth.users WHERE id = (select auth.uid()))
    );

-- =====================================================
-- 10. AI Settings
-- =====================================================

DROP POLICY IF EXISTS "ai_settings_admin_manage" ON "public"."ai_settings";
CREATE POLICY "ai_settings_admin_manage" ON "public"."ai_settings"
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.user_roles 
            WHERE user_id = (select auth.uid()) 
            AND role IN ('admin', 'platform_admin')
            AND tenant_id = ai_settings.tenant_id
        )
    );

-- =====================================================
-- 11. Tenant Settings
-- =====================================================

DROP POLICY IF EXISTS "tenant_settings_admin_manage" ON "public"."tenant_settings";
CREATE POLICY "tenant_settings_admin_manage" ON "public"."tenant_settings"
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.user_roles 
            WHERE user_id = (select auth.uid()) 
            AND role IN ('admin', 'platform_admin')
            AND tenant_id = tenant_settings.tenant_id
        )
    );
