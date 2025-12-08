-- ============================================================================
-- Security Hardening Part 2: Core Tables
-- Enables RLS on original 38 core tables
-- ============================================================================


-- Secure table: organizations
ALTER TABLE "organizations" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "organizations_auth_read" ON "organizations"
  FOR SELECT
  TO authenticated
  USING (true);

-- Secure table: tenants
ALTER TABLE "tenants" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenants_auth_read" ON "tenants"
  FOR SELECT
  TO authenticated
  USING (true);

-- Secure table: schools
ALTER TABLE "schools" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "schools_tenant_isolation" ON "schools"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: profiles
ALTER TABLE "profiles" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "profiles_user_isolation" ON "profiles"
  USING (id = auth.uid());
CREATE POLICY "profiles_view_tenant" ON "profiles"
  FOR SELECT
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: user_roles
ALTER TABLE "user_roles" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user_roles_user_isolation" ON "user_roles"
  USING (user_id = auth.uid());
CREATE POLICY "user_roles_view_tenant" ON "user_roles"
  FOR SELECT
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: platform_admins
ALTER TABLE "platform_admins" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "platform_admins_user_isolation" ON "platform_admins"
  USING (user_id = auth.uid());

-- Secure table: departments
ALTER TABLE "departments" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "departments_tenant_isolation" ON "departments"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: academic_years
ALTER TABLE "academic_years" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "academic_years_tenant_isolation" ON "academic_years"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: terms
ALTER TABLE "terms" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "terms_tenant_isolation" ON "terms"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: courses
ALTER TABLE "courses" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "courses_tenant_isolation" ON "courses"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: class_sections
ALTER TABLE "class_sections" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "class_sections_tenant_isolation" ON "class_sections"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: staff
ALTER TABLE "staff" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "staff_tenant_isolation" ON "staff"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: students
ALTER TABLE "students" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "students_tenant_isolation" ON "students"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: parents
ALTER TABLE "parents" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "parents_tenant_isolation" ON "parents"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: parent_student_links
ALTER TABLE "parent_student_links" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "parent_student_links_auth_read" ON "parent_student_links"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "parent_student_links_admin_all" ON "parent_student_links"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: enrollments
ALTER TABLE "enrollments" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "enrollments_tenant_isolation" ON "enrollments"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: assessments
ALTER TABLE "assessments" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "assessments_auth_read" ON "assessments"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "assessments_admin_all" ON "assessments"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: grades
ALTER TABLE "grades" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "grades_tenant_isolation" ON "grades"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: grade_audits
ALTER TABLE "grade_audits" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "grade_audits_tenant_isolation" ON "grade_audits"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: fee_structures
ALTER TABLE "fee_structures" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "fee_structures_tenant_isolation" ON "fee_structures"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: invoices
ALTER TABLE "invoices" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "invoices_tenant_isolation" ON "invoices"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: payments
ALTER TABLE "payments" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "payments_tenant_isolation" ON "payments"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: mpesa_settings
ALTER TABLE "mpesa_settings" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "mpesa_settings_tenant_isolation" ON "mpesa_settings"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: attendance_sessions
ALTER TABLE "attendance_sessions" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "attendance_sessions_tenant_isolation" ON "attendance_sessions"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: attendance_records
ALTER TABLE "attendance_records" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "attendance_records_tenant_isolation" ON "attendance_records"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: notifications
ALTER TABLE "notifications" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "notifications_tenant_isolation" ON "notifications"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: communications
ALTER TABLE "communications" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "communications_tenant_isolation" ON "communications"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: announcements
ALTER TABLE "announcements" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "announcements_tenant_isolation" ON "announcements"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: audit_logs
ALTER TABLE "audit_logs" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "audit_logs_tenant_isolation" ON "audit_logs"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: activities
ALTER TABLE "activities" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "activities_tenant_isolation" ON "activities"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: error_logs
ALTER TABLE "error_logs" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "error_logs_tenant_isolation" ON "error_logs"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: user_identity
ALTER TABLE "user_identity" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user_identity_user_isolation" ON "user_identity"
  USING (user_id = auth.uid());

-- Secure table: user_sessions
ALTER TABLE "user_sessions" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user_sessions_tenant_isolation" ON "user_sessions"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: import_locks
ALTER TABLE "import_locks" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "import_locks_tenant_isolation" ON "import_locks"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: tenant_feature_flags
ALTER TABLE "tenant_feature_flags" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant_feature_flags_tenant_isolation" ON "tenant_feature_flags"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: system_notifications
ALTER TABLE "system_notifications" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "system_notifications_auth_read" ON "system_notifications"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "system_notifications_admin_all" ON "system_notifications"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: system_health_metrics
ALTER TABLE "system_health_metrics" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "system_health_metrics_auth_read" ON "system_health_metrics"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "system_health_metrics_admin_all" ON "system_health_metrics"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: performance_metrics
ALTER TABLE "performance_metrics" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "performance_metrics_tenant_isolation" ON "performance_metrics"
  USING (tenant_id = (SELECT public.current_tenant_id()));
