-- strict policy consolidation and index cleanup

-- 1. Drop duplicate indexes
DROP INDEX IF EXISTS idx_course_materials_tenant;
DROP INDEX IF EXISTS idx_user_sessions_user;
DROP INDEX IF EXISTS idx_webauthn_credentials_credential_id;

-- 2. Refactor Policies to avoid "Multiple permissive policies"
-- Strategy: Separate SELECT from MODIFY (INSERT, UPDATE, DELETE)

-- assignment_files
DROP POLICY IF EXISTS "assignment_files_modify" ON "public"."assignment_files";
DROP POLICY IF EXISTS "assignment_files_select" ON "public"."assignment_files";

CREATE POLICY "assignment_files_select" ON "public"."assignment_files"
FOR SELECT USING (
  (EXISTS (
     SELECT 1 FROM "public"."assignments" "a"
     JOIN "public"."enrollments" "e" ON "e"."class_section_id" = "a"."class_section_id"
     JOIN "public"."students" "s" ON "s"."id" = "e"."student_id"
     WHERE "a"."id" = "assignment_files"."assignment_id"
     AND "s"."profile_id" = (select auth.uid())
     AND "e"."status" = 'active'
  ))
  OR
  (EXISTS (
    SELECT 1 FROM "public"."user_roles" "ur"
    WHERE "ur"."user_id" = (select auth.uid())
    AND "ur"."tenant_id" = "assignment_files"."tenant_id"
    AND "ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'school_admin'::"public"."app_role", 'principal'::"public"."app_role", 'hod'::"public"."app_role", 'teacher'::"public"."app_role"])
  ))
  OR
  (EXISTS (
    SELECT 1 FROM "public"."platform_admins"
    WHERE "user_id" = (select auth.uid())
  ))
);

CREATE POLICY "assignment_files_insert" ON "public"."assignment_files"
FOR INSERT WITH CHECK (
  ("uploaded_by" = (select auth.uid()))
  OR
  (EXISTS (
    SELECT 1 FROM "public"."user_roles" "ur"
    WHERE "ur"."user_id" = (select auth.uid())
    AND "ur"."tenant_id" = "assignment_files"."tenant_id"
    AND "ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'school_admin'::"public"."app_role", 'principal'::"public"."app_role", 'teacher'::"public"."app_role"])
  ))
);

CREATE POLICY "assignment_files_update" ON "public"."assignment_files"
FOR UPDATE USING (
  ("uploaded_by" = (select auth.uid()))
  OR
  (EXISTS (
    SELECT 1 FROM "public"."user_roles" "ur"
    WHERE "ur"."user_id" = (select auth.uid())
    AND "ur"."tenant_id" = "assignment_files"."tenant_id"
    AND "ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'school_admin'::"public"."app_role", 'principal'::"public"."app_role"])
  ))
);

CREATE POLICY "assignment_files_delete" ON "public"."assignment_files"
FOR DELETE USING (
  ("uploaded_by" = (select auth.uid()))
  OR
  (EXISTS (
    SELECT 1 FROM "public"."user_roles" "ur"
    WHERE "ur"."user_id" = (select auth.uid())
    AND "ur"."tenant_id" = "assignment_files"."tenant_id"
    AND "ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'school_admin'::"public"."app_role", 'principal'::"public"."app_role"])
  ))
);


-- fee_reminder_rules
DROP POLICY IF EXISTS "fee_reminder_rules_modify" ON "public"."fee_reminder_rules";
DROP POLICY IF EXISTS "fee_reminder_rules_select" ON "public"."fee_reminder_rules";

CREATE POLICY "fee_reminder_rules_select" ON "public"."fee_reminder_rules"
FOR SELECT USING (
  "tenant_id" IN (
    SELECT "profiles"."tenant_id" FROM "public"."profiles"
    WHERE "profiles"."id" = (select auth.uid())
  )
);

CREATE POLICY "fee_reminder_rules_modify" ON "public"."fee_reminder_rules"
FOR ALL USING (
  EXISTS (
    SELECT 1 FROM "public"."user_roles" "ur"
    WHERE "ur"."user_id" = (select auth.uid())
    AND "ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'finance'::"public"."app_role", 'school_admin'::"public"."app_role"])
    AND "ur"."tenant_id" = "fee_reminder_rules"."tenant_id"
  )
);
-- Note: 'modify' FOR ALL is okay here because SELECT is handled by 'select' policy? 
-- WAIT: Supabase warns "Multiple permissive policies... for SELECT". 
-- If 'modify' is FOR ALL, it includes SELECT. 
-- So 'modify' MUST capture INSERT, UPDATE, DELETE, but NOT SELECT.
DROP POLICY IF EXISTS "fee_reminder_rules_modify" ON "public"."fee_reminder_rules"; -- safety

CREATE POLICY "fee_reminder_rules_insert" ON "public"."fee_reminder_rules"
FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM "public"."user_roles" "ur"
    WHERE "ur"."user_id" = (select auth.uid())
    AND "ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'finance'::"public"."app_role", 'school_admin'::"public"."app_role"])
    AND "ur"."tenant_id" = "fee_reminder_rules"."tenant_id"
  )
);

CREATE POLICY "fee_reminder_rules_update" ON "public"."fee_reminder_rules"
FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM "public"."user_roles" "ur"
    WHERE "ur"."user_id" = (select auth.uid())
    AND "ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'finance'::"public"."app_role", 'school_admin'::"public"."app_role"])
    AND "ur"."tenant_id" = "fee_reminder_rules"."tenant_id"
  )
);

CREATE POLICY "fee_reminder_rules_delete" ON "public"."fee_reminder_rules"
FOR DELETE USING (
  EXISTS (
    SELECT 1 FROM "public"."user_roles" "ur"
    WHERE "ur"."user_id" = (select auth.uid())
    AND "ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'finance'::"public"."app_role", 'school_admin'::"public"."app_role"])
    AND "ur"."tenant_id" = "fee_reminder_rules"."tenant_id"
  )
);


-- message_templates
DROP POLICY IF EXISTS "message_templates_modify" ON "public"."message_templates";
DROP POLICY IF EXISTS "message_templates_select" ON "public"."message_templates";

CREATE POLICY "message_templates_select" ON "public"."message_templates"
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM "public"."user_roles" "ur"
    WHERE "ur"."user_id" = (select auth.uid())
    AND "ur"."tenant_id" = "message_templates"."tenant_id"
  )
);

CREATE POLICY "message_templates_insert" ON "public"."message_templates"
FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM "public"."user_roles" "ur"
    WHERE "ur"."user_id" = (select auth.uid())
    AND "ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'school_admin'::"public"."app_role", 'principal'::"public"."app_role", 'hod'::"public"."app_role"])
    AND "ur"."tenant_id" = "message_templates"."tenant_id"
  )
);

CREATE POLICY "message_templates_update" ON "public"."message_templates"
FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM "public"."user_roles" "ur"
    WHERE "ur"."user_id" = (select auth.uid())
    AND "ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'school_admin'::"public"."app_role", 'principal'::"public"."app_role", 'hod'::"public"."app_role"])
    AND "ur"."tenant_id" = "message_templates"."tenant_id"
  )
);

CREATE POLICY "message_templates_delete" ON "public"."message_templates"
FOR DELETE USING (
  EXISTS (
    SELECT 1 FROM "public"."user_roles" "ur"
    WHERE "ur"."user_id" = (select auth.uid())
    AND "ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'school_admin'::"public"."app_role", 'principal'::"public"."app_role", 'hod'::"public"."app_role"])
    AND "ur"."tenant_id" = "message_templates"."tenant_id"
  )
);


-- platform_settings
DROP POLICY IF EXISTS "platform_settings_access" ON "public"."platform_settings";
DROP POLICY IF EXISTS "platform_settings_manage" ON "public"."platform_settings";

CREATE POLICY "platform_settings_select" ON "public"."platform_settings"
FOR SELECT USING (true);

CREATE POLICY "platform_settings_insert" ON "public"."platform_settings"
FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM "public"."platform_admins"
    WHERE "user_id" = (select auth.uid())
  )
);

CREATE POLICY "platform_settings_update" ON "public"."platform_settings"
FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM "public"."platform_admins"
    WHERE "user_id" = (select auth.uid())
  )
);

CREATE POLICY "platform_settings_delete" ON "public"."platform_settings"
FOR DELETE USING (
  EXISTS (
    SELECT 1 FROM "public"."platform_admins"
    WHERE "user_id" = (select auth.uid())
  )
);


-- report_templates
DROP POLICY IF EXISTS "report_templates_modify" ON "public"."report_templates";
DROP POLICY IF EXISTS "report_templates_select" ON "public"."report_templates";

CREATE POLICY "report_templates_select" ON "public"."report_templates"
FOR SELECT USING (
  ("is_public" = true) OR 
  ("created_by" = (select auth.uid())) OR 
  (EXISTS (
    SELECT 1 FROM "public"."user_roles" "ur"
    WHERE "ur"."user_id" = (select auth.uid())
    AND "ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'platform_admin'::"public"."app_role", 'teacher'::"public"."app_role"])
    AND "ur"."tenant_id" = "report_templates"."tenant_id"
  ))
);

CREATE POLICY "report_templates_insert" ON "public"."report_templates"
FOR INSERT WITH CHECK (
  ("created_by" = (select auth.uid())) OR 
  (EXISTS (
    SELECT 1 FROM "public"."user_roles" "ur"
    WHERE "ur"."user_id" = (select auth.uid())
    AND "ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'platform_admin'::"public"."app_role"])
    AND "ur"."tenant_id" = "report_templates"."tenant_id"
  ))
);

CREATE POLICY "report_templates_update" ON "public"."report_templates"
FOR UPDATE USING (
  ("created_by" = (select auth.uid())) OR 
  (EXISTS (
    SELECT 1 FROM "public"."user_roles" "ur"
    WHERE "ur"."user_id" = (select auth.uid())
    AND "ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'platform_admin'::"public"."app_role"])
    AND "ur"."tenant_id" = "report_templates"."tenant_id"
  ))
);

CREATE POLICY "report_templates_delete" ON "public"."report_templates"
FOR DELETE USING (
  ("created_by" = (select auth.uid())) OR 
  (EXISTS (
    SELECT 1 FROM "public"."user_roles" "ur"
    WHERE "ur"."user_id" = (select auth.uid())
    AND "ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'platform_admin'::"public"."app_role"])
    AND "ur"."tenant_id" = "report_templates"."tenant_id"
  ))
);


-- resource_permissions
DROP POLICY IF EXISTS "resource_permissions_manage" ON "public"."resource_permissions";
DROP POLICY IF EXISTS "resource_permissions_select" ON "public"."resource_permissions";

CREATE POLICY "resource_permissions_select" ON "public"."resource_permissions"
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM "public"."platform_admins"
    WHERE "user_id" = (select auth.uid())
  )
);

CREATE POLICY "resource_permissions_insert" ON "public"."resource_permissions"
FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM "public"."platform_admins"
    WHERE "user_id" = (select auth.uid())
  )
);

CREATE POLICY "resource_permissions_update" ON "public"."resource_permissions"
FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM "public"."platform_admins"
    WHERE "user_id" = (select auth.uid())
  )
);

CREATE POLICY "resource_permissions_delete" ON "public"."resource_permissions"
FOR DELETE USING (
  EXISTS (
    SELECT 1 FROM "public"."platform_admins"
    WHERE "user_id" = (select auth.uid())
  )
);


-- student_transport
DROP POLICY IF EXISTS "student_transport_parent_view" ON "public"."student_transport";
DROP POLICY IF EXISTS "student_transport_tenant_isolation" ON "public"."student_transport";

CREATE POLICY "student_transport_select" ON "public"."student_transport"
FOR SELECT USING (
  ("tenant_id" = (select current_tenant_id()))
  OR
  (EXISTS (
    SELECT 1 FROM "public"."parent_student_links" "psl"
    JOIN "public"."parents" "p" ON "p"."id" = "psl"."parent_id"
    WHERE "psl"."student_id" = "student_transport"."student_id"
    AND "p"."profile_id" = (select auth.uid())
  ))
);

CREATE POLICY "student_transport_insert" ON "public"."student_transport"
FOR INSERT WITH CHECK (
  ("tenant_id" = (select current_tenant_id()))
  AND
  (EXISTS (
     SELECT 1 FROM "public"."user_roles" "ur"
     WHERE "ur"."user_id" = (select auth.uid())
     AND "ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'school_admin'::"public"."app_role"])
     AND "ur"."tenant_id" = "student_transport"."tenant_id"
  ))
);

CREATE POLICY "student_transport_update" ON "public"."student_transport"
FOR UPDATE USING (
  ("tenant_id" = (select current_tenant_id()))
  AND
  (EXISTS (
     SELECT 1 FROM "public"."user_roles" "ur"
     WHERE "ur"."user_id" = (select auth.uid())
     AND "ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'school_admin'::"public"."app_role"])
     AND "ur"."tenant_id" = "student_transport"."tenant_id"
  ))
);

CREATE POLICY "student_transport_delete" ON "public"."student_transport"
FOR DELETE USING (
  ("tenant_id" = (select current_tenant_id()))
  AND
  (EXISTS (
     SELECT 1 FROM "public"."user_roles" "ur"
     WHERE "ur"."user_id" = (select auth.uid())
     AND "ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'school_admin'::"public"."app_role"])
     AND "ur"."tenant_id" = "student_transport"."tenant_id"
  ))
);


-- submission_files
DROP POLICY IF EXISTS "submission_files_modify" ON "public"."submission_files";
DROP POLICY IF EXISTS "submission_files_own" ON "public"."submission_files";
DROP POLICY IF EXISTS "submission_files_select" ON "public"."submission_files";

CREATE POLICY "submission_files_select" ON "public"."submission_files"
FOR SELECT USING (
  (EXISTS (
    SELECT 1 FROM "public"."assignment_submissions" "s"
    JOIN "public"."students" "st" ON "st"."id" = "s"."student_id"
    WHERE "s"."id" = "submission_files"."submission_id"
    AND "st"."profile_id" = (select auth.uid())
  ))
  OR
  (EXISTS (
    SELECT 1 FROM "public"."user_roles" "ur"
    WHERE "ur"."user_id" = (select auth.uid())
    AND "ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'school_admin'::"public"."app_role", 'principal'::"public"."app_role", 'hod'::"public"."app_role", 'teacher'::"public"."app_role", 'exam_officer'::"public"."app_role"])
    AND "ur"."tenant_id" = "submission_files"."tenant_id"
  ))
  OR
  (EXISTS (
    SELECT 1 FROM "public"."platform_admins"
    WHERE "platform_admins"."user_id" = (select auth.uid())
  ))
);

CREATE POLICY "submission_files_insert" ON "public"."submission_files"
FOR INSERT WITH CHECK (
  ("uploaded_by" = (select auth.uid()))
  OR
  ("tenant_id" IN (
    SELECT "user_roles"."tenant_id" FROM "public"."user_roles"
    WHERE "user_roles"."user_id" = (select auth.uid())
    AND "user_roles"."role" = ANY (ARRAY['teacher'::"public"."app_role", 'principal'::"public"."app_role", 'admin'::"public"."app_role"])
  ))
);

CREATE POLICY "submission_files_update" ON "public"."submission_files"
FOR UPDATE USING (
  ("uploaded_by" = (select auth.uid()))
  OR
  ("tenant_id" IN (
    SELECT "user_roles"."tenant_id" FROM "public"."user_roles"
    WHERE "user_roles"."user_id" = (select auth.uid())
    AND "user_roles"."role" = ANY (ARRAY['teacher'::"public"."app_role", 'principal'::"public"."app_role", 'admin'::"public"."app_role"])
  ))
);

CREATE POLICY "submission_files_delete" ON "public"."submission_files"
FOR DELETE USING (
  ("uploaded_by" = (select auth.uid()))
  OR
  ("tenant_id" IN (
    SELECT "user_roles"."tenant_id" FROM "public"."user_roles"
    WHERE "user_roles"."user_id" = (select auth.uid())
    AND "user_roles"."role" = ANY (ARRAY['teacher'::"public"."app_role", 'principal'::"public"."app_role", 'admin'::"public"."app_role"])
  ))
);


-- submission_rubric_scores
DROP POLICY IF EXISTS "rubric_scores_manage" ON "public"."submission_rubric_scores";
DROP POLICY IF EXISTS "rubric_scores_select" ON "public"."submission_rubric_scores";

CREATE POLICY "rubric_scores_select" ON "public"."submission_rubric_scores"
FOR SELECT USING (
  "tenant_id" IN (
     SELECT "profiles"."tenant_id" FROM "public"."profiles"
     WHERE "profiles"."id" = (select auth.uid())
  )
);

CREATE POLICY "rubric_scores_insert" ON "public"."submission_rubric_scores"
FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM "public"."user_roles" "ur"
    WHERE "ur"."user_id" = (select auth.uid())
    AND "ur"."role" = ANY (ARRAY['teacher'::"public"."app_role", 'admin'::"public"."app_role", 'hod'::"public"."app_role"])
    AND "ur"."tenant_id" = "submission_rubric_scores"."tenant_id"
  )
);

CREATE POLICY "rubric_scores_update" ON "public"."submission_rubric_scores"
FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM "public"."user_roles" "ur"
    WHERE "ur"."user_id" = (select auth.uid())
    AND "ur"."role" = ANY (ARRAY['teacher'::"public"."app_role", 'admin'::"public"."app_role", 'hod'::"public"."app_role"])
    AND "ur"."tenant_id" = "submission_rubric_scores"."tenant_id"
  )
);

CREATE POLICY "rubric_scores_delete" ON "public"."submission_rubric_scores"
FOR DELETE USING (
  EXISTS (
    SELECT 1 FROM "public"."user_roles" "ur"
    WHERE "ur"."user_id" = (select auth.uid())
    AND "ur"."role" = ANY (ARRAY['teacher'::"public"."app_role", 'admin'::"public"."app_role", 'hod'::"public"."app_role"])
    AND "ur"."tenant_id" = "submission_rubric_scores"."tenant_id"
  )
);


-- tenant_settings
DROP POLICY IF EXISTS "tenant_settings_manage" ON "public"."tenant_settings";
DROP POLICY IF EXISTS "tenant_settings_select" ON "public"."tenant_settings";

CREATE POLICY "tenant_settings_select" ON "public"."tenant_settings"
FOR SELECT USING (
  "tenant_id" = (select current_tenant_id())
);

CREATE POLICY "tenant_settings_insert" ON "public"."tenant_settings"
FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM "public"."user_roles" "ur"
    WHERE "ur"."user_id" = (select auth.uid())
    AND "ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'platform_admin'::"public"."app_role"])
    AND "ur"."tenant_id" = "tenant_settings"."tenant_id"
  )
);

CREATE POLICY "tenant_settings_update" ON "public"."tenant_settings"
FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM "public"."user_roles" "ur"
    WHERE "ur"."user_id" = (select auth.uid())
    AND "ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'platform_admin'::"public"."app_role"])
    AND "ur"."tenant_id" = "tenant_settings"."tenant_id"
  )
);

CREATE POLICY "tenant_settings_delete" ON "public"."tenant_settings"
FOR DELETE USING (
  EXISTS (
    SELECT 1 FROM "public"."user_roles" "ur"
    WHERE "ur"."user_id" = (select auth.uid())
    AND "ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'platform_admin'::"public"."app_role"])
    AND "ur"."tenant_id" = "tenant_settings"."tenant_id"
  )
);


-- tenants_registry
DROP POLICY IF EXISTS "tenants_registry_manage" ON "public"."tenants_registry";
DROP POLICY IF EXISTS "tenants_registry_select" ON "public"."tenants_registry";

CREATE POLICY "tenants_registry_select" ON "public"."tenants_registry"
FOR SELECT USING (true);

CREATE POLICY "tenants_registry_insert" ON "public"."tenants_registry"
FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM "public"."platform_admins"
    WHERE "user_id" = (select auth.uid())
  )
);

CREATE POLICY "tenants_registry_update" ON "public"."tenants_registry"
FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM "public"."platform_admins"
    WHERE "user_id" = (select auth.uid())
  )
);

CREATE POLICY "tenants_registry_delete" ON "public"."tenants_registry"
FOR DELETE USING (
  EXISTS (
    SELECT 1 FROM "public"."platform_admins"
    WHERE "user_id" = (select auth.uid())
  )
);


-- user_invitations_v2
DROP POLICY IF EXISTS "user_invitations_v2_modify" ON "public"."user_invitations_v2";
DROP POLICY IF EXISTS "user_invitations_v2_select" ON "public"."user_invitations_v2";

CREATE POLICY "user_invitations_v2_select" ON "public"."user_invitations_v2"
FOR SELECT USING (
  (EXISTS (
    SELECT 1 FROM "public"."user_roles" "ur"
    WHERE "ur"."user_id" = (select auth.uid())
    AND "ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'owner'::"public"."app_role", 'principal'::"public"."app_role", 'platform_admin'::"public"."app_role"])
    AND "ur"."tenant_id" = "user_invitations_v2"."tenant_id"
  ))
  OR
  ("status" = 'pending' AND "expires_at" > now()) 
);

CREATE POLICY "user_invitations_v2_insert" ON "public"."user_invitations_v2"
FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM "public"."user_roles" "ur"
    WHERE "ur"."user_id" = (select auth.uid())
    AND "ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'owner'::"public"."app_role", 'principal'::"public"."app_role", 'platform_admin'::"public"."app_role"])
    AND "ur"."tenant_id" = "user_invitations_v2"."tenant_id"
  )
);

CREATE POLICY "user_invitations_v2_update" ON "public"."user_invitations_v2"
FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM "public"."user_roles" "ur"
    WHERE "ur"."user_id" = (select auth.uid())
    AND "ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'owner'::"public"."app_role", 'principal'::"public"."app_role", 'platform_admin'::"public"."app_role"])
    AND "ur"."tenant_id" = "user_invitations_v2"."tenant_id"
  )
);

CREATE POLICY "user_invitations_v2_delete" ON "public"."user_invitations_v2"
FOR DELETE USING (
  EXISTS (
    SELECT 1 FROM "public"."user_roles" "ur"
    WHERE "ur"."user_id" = (select auth.uid())
    AND "ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'owner'::"public"."app_role", 'principal'::"public"."app_role", 'platform_admin'::"public"."app_role"])
    AND "ur"."tenant_id" = "user_invitations_v2"."tenant_id"
  )
);


-- user_security_settings
DROP POLICY IF EXISTS "user_security_settings_modify" ON "public"."user_security_settings";
DROP POLICY IF EXISTS "user_security_settings_select" ON "public"."user_security_settings";

CREATE POLICY "user_security_settings_select" ON "public"."user_security_settings"
FOR SELECT USING (
  ("user_id" = (select auth.uid()))
  OR
  (EXISTS (
    SELECT 1 FROM "public"."user_roles" "ur"
    WHERE "ur"."user_id" = (select auth.uid())
    AND "ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'school_admin'::"public"."app_role", 'finance'::"public"."app_role", 'platform_admin'::"public"."app_role"])
    AND "ur"."tenant_id" = "user_security_settings"."tenant_id"
  ))
);

CREATE POLICY "user_security_settings_insert" ON "public"."user_security_settings"
FOR INSERT WITH CHECK (
  ("user_id" = (select auth.uid()))
);

CREATE POLICY "user_security_settings_update" ON "public"."user_security_settings"
FOR UPDATE USING (
  ("user_id" = (select auth.uid()))
);

CREATE POLICY "user_security_settings_delete" ON "public"."user_security_settings"
FOR DELETE USING (
  ("user_id" = (select auth.uid()))
);


-- user_sessions
DROP POLICY IF EXISTS "user_sessions_modify" ON "public"."user_sessions";
DROP POLICY IF EXISTS "user_sessions_select" ON "public"."user_sessions";

CREATE POLICY "user_sessions_select" ON "public"."user_sessions"
FOR SELECT USING (
  ("user_id" = (select auth.uid()))
  OR
  (EXISTS (
    SELECT 1 FROM "public"."user_roles" "ur"
    WHERE "ur"."user_id" = (select auth.uid())
    AND "ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'platform_admin'::"public"."app_role"])
    AND "ur"."tenant_id" = "user_sessions"."tenant_id"
  ))
);

CREATE POLICY "user_sessions_insert" ON "public"."user_sessions"
FOR INSERT WITH CHECK (
  ("user_id" = (select auth.uid()))
);

CREATE POLICY "user_sessions_update" ON "public"."user_sessions"
FOR UPDATE USING (
  ("user_id" = (select auth.uid()))
);

CREATE POLICY "user_sessions_delete" ON "public"."user_sessions"
FOR DELETE USING (
  ("user_id" = (select auth.uid()))
);


-- assignment_reminder_rules
DROP POLICY IF EXISTS "reminder_rules_manage" ON "public"."assignment_reminder_rules";
DROP POLICY IF EXISTS "reminder_rules_select" ON "public"."assignment_reminder_rules";

CREATE POLICY "reminder_rules_select" ON "public"."assignment_reminder_rules"
FOR SELECT USING (
  "tenant_id" IN (
    SELECT "profiles"."tenant_id" FROM "public"."profiles"
    WHERE "profiles"."id" = (select auth.uid())
  )
);

CREATE POLICY "reminder_rules_insert" ON "public"."assignment_reminder_rules"
FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM "public"."assignments" "a"
    WHERE "a"."id" = "assignment_reminder_rules"."assignment_id"
    AND "a"."created_by" = (select auth.uid())
  )
);

CREATE POLICY "reminder_rules_update" ON "public"."assignment_reminder_rules"
FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM "public"."assignments" "a"
    WHERE "a"."id" = "assignment_reminder_rules"."assignment_id"
    AND "a"."created_by" = (select auth.uid())
  )
);

CREATE POLICY "reminder_rules_delete" ON "public"."assignment_reminder_rules"
FOR DELETE USING (
  EXISTS (
    SELECT 1 FROM "public"."assignments" "a"
    WHERE "a"."id" = "assignment_reminder_rules"."assignment_id"
    AND "a"."created_by" = (select auth.uid())
  )
);


-- rubric_criteria
DROP POLICY IF EXISTS "criteria_manage" ON "public"."rubric_criteria";
DROP POLICY IF EXISTS "criteria_select" ON "public"."rubric_criteria";

CREATE POLICY "criteria_select" ON "public"."rubric_criteria"
FOR SELECT USING (
  "tenant_id" IN (
    SELECT "profiles"."tenant_id" FROM "public"."profiles"
    WHERE "profiles"."id" = (select auth.uid())
  )
);

CREATE POLICY "criteria_insert" ON "public"."rubric_criteria"
FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM "public"."grading_rubrics" "gr"
    WHERE "gr"."id" = "rubric_criteria"."rubric_id"
    AND (
      "gr"."created_by" = (select auth.uid())
      OR
      EXISTS (
        SELECT 1 FROM "public"."user_roles" "ur"
        WHERE "ur"."user_id" = (select auth.uid())
        AND "ur"."role" = ANY (ARRAY['hod'::"public"."app_role", 'principal'::"public"."app_role", 'admin'::"public"."app_role", 'school_admin'::"public"."app_role"])
        AND "ur"."tenant_id" = "gr"."tenant_id"
      )
    )
  )
);

CREATE POLICY "criteria_update" ON "public"."rubric_criteria"
FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM "public"."grading_rubrics" "gr"
    WHERE "gr"."id" = "rubric_criteria"."rubric_id"
    AND (
      "gr"."created_by" = (select auth.uid())
      OR
      EXISTS (
        SELECT 1 FROM "public"."user_roles" "ur"
        WHERE "ur"."user_id" = (select auth.uid())
        AND "ur"."role" = ANY (ARRAY['hod'::"public"."app_role", 'principal'::"public"."app_role", 'admin'::"public"."app_role", 'school_admin'::"public"."app_role"])
        AND "ur"."tenant_id" = "gr"."tenant_id"
      )
    )
  )
);

CREATE POLICY "criteria_delete" ON "public"."rubric_criteria"
FOR DELETE USING (
  EXISTS (
    SELECT 1 FROM "public"."grading_rubrics" "gr"
    WHERE "gr"."id" = "rubric_criteria"."rubric_id"
    AND (
      "gr"."created_by" = (select auth.uid())
      OR
      EXISTS (
        SELECT 1 FROM "public"."user_roles" "ur"
        WHERE "ur"."user_id" = (select auth.uid())
        AND "ur"."role" = ANY (ARRAY['hod'::"public"."app_role", 'principal'::"public"."app_role", 'admin'::"public"."app_role", 'school_admin'::"public"."app_role"])
        AND "ur"."tenant_id" = "gr"."tenant_id"
      )
    )
  )
);


-- rubric_levels
DROP POLICY IF EXISTS "levels_manage" ON "public"."rubric_levels";
DROP POLICY IF EXISTS "levels_select" ON "public"."rubric_levels";

CREATE POLICY "levels_select" ON "public"."rubric_levels"
FOR SELECT USING (
  "tenant_id" IN (
    SELECT "profiles"."tenant_id" FROM "public"."profiles"
    WHERE "profiles"."id" = (select auth.uid())
  )
);

CREATE POLICY "levels_insert" ON "public"."rubric_levels"
FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM "public"."rubric_criteria" "rc"
    JOIN "public"."grading_rubrics" "gr" ON "gr"."id" = "rc"."rubric_id"
    WHERE "rc"."id" = "rubric_levels"."criteria_id"
    AND (
      "gr"."created_by" = (select auth.uid())
      OR
      EXISTS (
        SELECT 1 FROM "public"."user_roles" "ur"
        WHERE "ur"."user_id" = (select auth.uid())
        AND "ur"."role" = ANY (ARRAY['hod'::"public"."app_role", 'principal'::"public"."app_role", 'admin'::"public"."app_role", 'school_admin'::"public"."app_role"])
        AND "ur"."tenant_id" = "gr"."tenant_id"
      )
    )
  )
);

CREATE POLICY "levels_update" ON "public"."rubric_levels"
FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM "public"."rubric_criteria" "rc"
    JOIN "public"."grading_rubrics" "gr" ON "gr"."id" = "rc"."rubric_id"
    WHERE "rc"."id" = "rubric_levels"."criteria_id"
    AND (
      "gr"."created_by" = (select auth.uid())
      OR
      EXISTS (
        SELECT 1 FROM "public"."user_roles" "ur"
        WHERE "ur"."user_id" = (select auth.uid())
        AND "ur"."role" = ANY (ARRAY['hod'::"public"."app_role", 'principal'::"public"."app_role", 'admin'::"public"."app_role", 'school_admin'::"public"."app_role"])
        AND "ur"."tenant_id" = "gr"."tenant_id"
      )
    )
  )
);

CREATE POLICY "levels_delete" ON "public"."rubric_levels"
FOR DELETE USING (
  EXISTS (
    SELECT 1 FROM "public"."rubric_criteria" "rc"
    JOIN "public"."grading_rubrics" "gr" ON "gr"."id" = "rc"."rubric_id"
    WHERE "rc"."id" = "rubric_levels"."criteria_id"
    AND (
      "gr"."created_by" = (select auth.uid())
      OR
      EXISTS (
        SELECT 1 FROM "public"."user_roles" "ur"
        WHERE "ur"."user_id" = (select auth.uid())
        AND "ur"."role" = ANY (ARRAY['hod'::"public"."app_role", 'principal'::"public"."app_role", 'admin'::"public"."app_role", 'school_admin'::"public"."app_role"])
        AND "ur"."tenant_id" = "gr"."tenant_id"
      )
    )
  )
);
