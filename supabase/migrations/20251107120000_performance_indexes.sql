-- Performance Optimization: Add Missing Indexes
-- Date: November 7, 2025
-- Purpose: Improve query performance for common access patterns

-- ============================================
-- Student-Related Indexes
-- ============================================

-- Fast lookup by admission number (used in search/import)
CREATE INDEX IF NOT EXISTS idx_students_admission_number
ON students(admission_number)
WHERE admission_number IS NOT NULL;

-- Fast lookup by tenant for multi-tenant queries
CREATE INDEX IF NOT EXISTS idx_students_tenant_school
ON students(tenant_id, school_id);

-- Student name search (case-insensitive)
CREATE INDEX IF NOT EXISTS idx_students_full_name_lower
ON students(LOWER(first_name), LOWER(last_name));

-- Active students lookup
CREATE INDEX IF NOT EXISTS idx_students_status
ON students(tenant_id, status)
WHERE status = 'active';

-- ============================================
-- Enrollment-Related Indexes
-- ============================================

-- Fast enrollment lookup by student and course
CREATE INDEX IF NOT EXISTS idx_enrollments_student_course
ON enrollments(student_id, course_id, academic_year_id);

-- Active enrollments by class
CREATE INDEX IF NOT EXISTS idx_enrollments_class_active
ON enrollments(class_section_id, status)
WHERE status = 'active';

-- Enrollments by academic year (for reports)
CREATE INDEX IF NOT EXISTS idx_enrollments_academic_year
ON enrollments(tenant_id, academic_year_id, status);

-- ============================================
-- Grades-Related Indexes
-- ============================================

-- Fast grade lookup by student and assessment
CREATE INDEX IF NOT EXISTS idx_grades_student_assessment
ON grades(student_id, assessment_id);

-- Grades by status for workflow
CREATE INDEX IF NOT EXISTS idx_grades_status
ON grades(tenant_id, status);

-- Released grades for student/parent view
CREATE INDEX IF NOT EXISTS idx_grades_released
ON grades(student_id, status)
WHERE status = 'principal_released';

-- Grade verification workflow
CREATE INDEX IF NOT EXISTS idx_grades_verification_status
ON grades(assessment_id, status);

-- Performance: Grades by course and term
CREATE INDEX IF NOT EXISTS idx_grades_course_term
ON grades(course_id, term_id);

-- ============================================
-- Attendance-Related Indexes
-- ============================================

-- Fast attendance lookup by student and date
CREATE INDEX IF NOT EXISTS idx_attendance_student_date
ON attendance(student_id, date);

-- Attendance by class and date (for marking)
CREATE INDEX IF NOT EXISTS idx_attendance_class_date
ON attendance(class_section_id, date);

-- Recent attendance for reports
CREATE INDEX IF NOT EXISTS idx_attendance_recent
ON attendance(tenant_id, date DESC);

-- Absent students for alerts
CREATE INDEX IF NOT EXISTS idx_attendance_absences
ON attendance(student_id, date, status)
WHERE status IN ('absent', 'excused');

-- ============================================
-- Fee & Payment-Related Indexes
-- ============================================

-- Invoices by student
CREATE INDEX IF NOT EXISTS idx_invoices_student
ON invoices(student_id, academic_year_id);

-- Unpaid invoices
CREATE INDEX IF NOT EXISTS idx_invoices_unpaid
ON invoices(tenant_id, status)
WHERE status IN ('pending', 'partial');

-- Invoices by status and due date
CREATE INDEX IF NOT EXISTS idx_invoices_status_due
ON invoices(tenant_id, status, due_date);

-- Payments by invoice
CREATE INDEX IF NOT EXISTS idx_payments_invoice
ON payments(invoice_id, status);

-- Recent payments
CREATE INDEX IF NOT EXISTS idx_payments_recent
ON payments(tenant_id, created_at DESC);

-- Payment reconciliation
CREATE INDEX IF NOT EXISTS idx_payments_reference
ON payments(reference_number)
WHERE reference_number IS NOT NULL;

-- ============================================
-- Staff & Assignment-Related Indexes
-- ============================================

-- Staff by tenant and role
CREATE INDEX IF NOT EXISTS idx_staff_tenant_role
ON staff(tenant_id, department_id);

-- Teacher course assignments
CREATE INDEX IF NOT EXISTS idx_course_assignments_teacher
ON course_assignments(teacher_id, academic_year_id);

-- Course assignments by class
CREATE INDEX IF NOT EXISTS idx_course_assignments_class
ON course_assignments(class_section_id, course_id);

-- ============================================
-- Communication-Related Indexes
-- ============================================

-- Messages by recipient
CREATE INDEX IF NOT EXISTS idx_messages_recipient
ON messages(recipient_id, read_at);

-- Unread messages
CREATE INDEX IF NOT EXISTS idx_messages_unread
ON messages(recipient_id, read_at)
WHERE read_at IS NULL;

-- Messages by sender
CREATE INDEX IF NOT EXISTS idx_messages_sender
ON messages(sender_id, created_at DESC);

-- ============================================
-- Notification-Related Indexes
-- ============================================

-- Unread notifications
CREATE INDEX IF NOT EXISTS idx_notifications_unread
ON notifications(user_id, read_at)
WHERE read_at IS NULL;

-- Recent notifications
CREATE INDEX IF NOT EXISTS idx_notifications_recent
ON notifications(user_id, created_at DESC);

-- ============================================
-- Audit & Security-Related Indexes
-- ============================================

-- Audit logs by user
CREATE INDEX IF NOT EXISTS idx_audit_logs_user
ON audit_logs(user_id, created_at DESC)
WHERE user_id IS NOT NULL;

-- Audit logs by resource
CREATE INDEX IF NOT EXISTS idx_audit_logs_resource
ON audit_logs(tenant_id, resource_type, resource_id);

-- Recent audit logs
CREATE INDEX IF NOT EXISTS idx_audit_logs_recent
ON audit_logs(tenant_id, created_at DESC);

-- ============================================
-- Session & Authentication-Related Indexes
-- ============================================

-- User roles lookup
CREATE INDEX IF NOT EXISTS idx_user_roles_user
ON user_roles(user_id);

-- Active sessions
CREATE INDEX IF NOT EXISTS idx_sessions_user_active
ON user_sessions(user_id, expires_at)
WHERE expires_at > NOW();

-- ============================================
-- Subscription & Entitlement-Related Indexes
-- ============================================

-- Active subscriptions by tenant
CREATE INDEX IF NOT EXISTS idx_tenant_subscription_active
ON tenant_subscription(tenant_id, status)
WHERE status IN ('trial', 'active', 'grace');

-- Plan features lookup
CREATE INDEX IF NOT EXISTS idx_plan_features_plan
ON plan_features(plan_id, feature_key);

-- Entitlement denials for analytics
CREATE INDEX IF NOT EXISTS idx_entitlement_denials_tenant
ON entitlement_denials(tenant_id, created_at DESC);

-- ============================================
-- Composite Indexes for Complex Queries
-- ============================================

-- Student grades summary (common dashboard query)
CREATE INDEX IF NOT EXISTS idx_grades_student_term_composite
ON grades(student_id, term_id, status)
WHERE status = 'principal_released';

-- Fee collection report (common finance query)
CREATE INDEX IF NOT EXISTS idx_invoices_term_status
ON invoices(tenant_id, academic_year_id, status, total_amount);

-- Attendance rate calculation
CREATE INDEX IF NOT EXISTS idx_attendance_student_range
ON attendance(student_id, date, status)
WHERE status IN ('present', 'late');

-- Teacher schedule (timetable query)
CREATE INDEX IF NOT EXISTS idx_timetable_teacher_day
ON timetable_slots(teacher_id, day_of_week, start_time);

-- ============================================
-- Covering Indexes (Include frequently accessed columns)
-- ============================================

-- Student list with essential info
CREATE INDEX IF NOT EXISTS idx_students_list_covering
ON students(tenant_id, school_id)
INCLUDE (first_name, last_name, admission_number, status);

-- Invoice list with amounts
CREATE INDEX IF NOT EXISTS idx_invoices_list_covering
ON invoices(tenant_id, status)
INCLUDE (invoice_number, student_id, total_amount, paid_amount, due_date);

-- ============================================
-- Analyze Tables for Query Planning
-- ============================================

-- Update statistics for query planner
ANALYZE students;
ANALYZE enrollments;
ANALYZE grades;
ANALYZE attendance;
ANALYZE invoices;
ANALYZE payments;
ANALYZE staff;
ANALYZE courses;

-- ============================================
-- Index Maintenance Notes
-- ============================================

-- Monitor index usage with:
-- SELECT * FROM pg_stat_user_indexes WHERE schemaname = 'public' ORDER BY idx_scan DESC;

-- Find unused indexes:
-- SELECT * FROM pg_stat_user_indexes WHERE idx_scan = 0 AND schemaname = 'public';

-- Index bloat check:
-- SELECT * FROM pgstattuple_approx('index_name');

-- Rebuild indexes if needed:
-- REINDEX TABLE students;

-- Schedule VACUUM ANALYZE monthly:
-- VACUUM ANALYZE;

