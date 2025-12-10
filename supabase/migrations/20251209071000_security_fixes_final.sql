-- Final Security Fixes
-- Addresses remaining mutable search paths and missing RLS policies

-- =====================================================
-- 1. Security: Fix Mutable Search Paths
-- =====================================================

ALTER FUNCTION "public"."calculate_rubric_score"(uuid) SET search_path = public;
ALTER FUNCTION "public"."get_pending_assignment_reminders"() SET search_path = public;
ALTER FUNCTION "public"."update_whatsapp_delivery_status"(text, text, text) SET search_path = public;
ALTER FUNCTION "public"."detect_attendance_patterns"(uuid) SET search_path = public;
ALTER FUNCTION "public"."calculate_student_risk_score"(uuid, uuid) SET search_path = public;
ALTER FUNCTION "public"."detect_timetable_conflicts"(uuid) SET search_path = public;
ALTER FUNCTION "public"."grade_to_points"(text) SET search_path = public;
ALTER FUNCTION "public"."calculate_student_gpa"(uuid, uuid, text) SET search_path = public;

-- =====================================================
-- 2. Security: Add Missing RLS Policies
-- =====================================================

-- webhook_logs (System logs, no tenant_id)
-- Policy: Only service_role can access
CREATE POLICY "service_role_access_webhook_logs" ON "public"."webhook_logs"
    FOR ALL TO service_role USING (true) WITH CHECK (true);

-- import_locks
CREATE POLICY "import_locks_tenant_isolation" ON "public"."import_locks"
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = (select auth.uid())));

-- import_logs
CREATE POLICY "import_logs_tenant_isolation" ON "public"."import_logs"
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = (select auth.uid())));

-- sms_logs
CREATE POLICY "sms_logs_tenant_isolation" ON "public"."sms_logs"
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = (select auth.uid())));

-- tenant_usage (Read only for users, write for service_role)
CREATE POLICY "tenant_usage_tenant_read" ON "public"."tenant_usage"
    FOR SELECT USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = (select auth.uid())));

CREATE POLICY "tenant_usage_service_write" ON "public"."tenant_usage"
    FOR ALL TO service_role USING (true) WITH CHECK (true);
