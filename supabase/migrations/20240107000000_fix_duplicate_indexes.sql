-- ============================================================================
-- Fix Duplicate Indexes Migration
-- Resolves 'duplicate_index' warnings by dropping redundant indexes
-- ============================================================================

-- 1. analytics_events: Drop idx_analytics_events_tenant (Keep ..._tenant_id)
DROP INDEX IF EXISTS "idx_analytics_events_tenant";

-- 2. attendance_records: Drop idx_attendance_records_student (Keep ..._student_id)
DROP INDEX IF EXISTS "idx_attendance_records_student";

-- 3. audit_logs: Drop idx_audit_logs_tenant, idx_audit_logs_user
DROP INDEX IF EXISTS "idx_audit_logs_tenant";
DROP INDEX IF EXISTS "idx_audit_logs_user";

-- 4. calendar_events: Drop idx_calendar_events_tenant
DROP INDEX IF EXISTS "idx_calendar_events_tenant";

-- 5. clubs: Drop idx_clubs_tenant
DROP INDEX IF EXISTS "idx_clubs_tenant";

-- 6. grades: Drop idx_grades_student, idx_grades_tenant
DROP INDEX IF EXISTS "idx_grades_student";
DROP INDEX IF EXISTS "idx_grades_tenant";

-- 7. guardians: Drop idx_guardians_tenant
DROP INDEX IF EXISTS "idx_guardians_tenant";

-- 8. invoices: Drop idx_invoices_student, idx_invoices_tenant
DROP INDEX IF EXISTS "idx_invoices_student";
DROP INDEX IF EXISTS "idx_invoices_tenant";

-- 9. library_books: Drop idx_library_books_tenant
DROP INDEX IF EXISTS "idx_library_books_tenant";

-- 10. messages: Drop idx_messages_tenant
DROP INDEX IF EXISTS "idx_messages_tenant";

-- 11. notifications: Drop idx_notifications_tenant, idx_notifications_user
DROP INDEX IF EXISTS "idx_notifications_tenant";
DROP INDEX IF EXISTS "idx_notifications_user";

-- 12. payments: Drop idx_payments_tenant
DROP INDEX IF EXISTS "idx_payments_tenant";

-- 13. profiles: Drop idx_profiles_school, idx_profiles_tenant
DROP INDEX IF EXISTS "idx_profiles_school";
DROP INDEX IF EXISTS "idx_profiles_tenant";

-- 14. programs: Drop idx_programs_tenant
DROP INDEX IF EXISTS "idx_programs_tenant";

-- 15. receipts: Drop idx_receipts_tenant
DROP INDEX IF EXISTS "idx_receipts_tenant";

-- 16. staff: Drop idx_staff_profile, idx_staff_school, idx_staff_tenant
DROP INDEX IF EXISTS "idx_staff_profile";
DROP INDEX IF EXISTS "idx_staff_school";
DROP INDEX IF EXISTS "idx_staff_tenant";

-- 17. student_documents: Drop idx_student_documents_student
DROP INDEX IF EXISTS "idx_student_documents_student";

-- 18. student_guardians: Drop idx_student_guardians_student
DROP INDEX IF EXISTS "idx_student_guardians_student";

-- 19. students: Drop idx_students_class, idx_students_school, idx_students_tenant
DROP INDEX IF EXISTS "idx_students_class";
DROP INDEX IF EXISTS "idx_students_school";
DROP INDEX IF EXISTS "idx_students_tenant";

-- 20. usage_events: Drop idx_usage_events_tenant
DROP INDEX IF EXISTS "idx_usage_events_tenant";

-- 21. user_roles: Drop idx_user_roles_tenant, idx_user_roles_user
DROP INDEX IF EXISTS "idx_user_roles_tenant";
DROP INDEX IF EXISTS "idx_user_roles_user";
