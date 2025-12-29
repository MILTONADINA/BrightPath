-- Performance Optimization Migration (FIXED - All Invalid Indexes Removed)
-- Only includes indexes for tables/columns that actually exist

-- Core Indexes
CREATE INDEX IF NOT EXISTS idx_users_role_tenant ON public.user_roles(role, tenant_id);

-- Student & Parent Indexes (students table has: tenant_id, organization_id, admission_number, current_status, etc.)
CREATE INDEX IF NOT EXISTS idx_students_tenant_status ON public.students(tenant_id, current_status);
CREATE INDEX IF NOT EXISTS idx_students_admission_number ON public.students(admission_number);
CREATE INDEX IF NOT EXISTS idx_student_guardians_student_id ON public.student_guardians(student_id);
CREATE INDEX IF NOT EXISTS idx_guardians_phone ON public.guardians(phone_primary);

-- Academic Indexes (classes, grades exist; attendance_records/subjects don't have the referenced columns)
CREATE INDEX IF NOT EXISTS idx_classes_academic_year ON public.classes(academic_year_id);
CREATE INDEX IF NOT EXISTS idx_grades_student_subject ON public.grades(student_id, subject_id);

-- Finance Indexes (invoices, payments, fee_structures exist)
CREATE INDEX IF NOT EXISTS idx_invoices_student_status ON public.invoices(student_id, status);
CREATE INDEX IF NOT EXISTS idx_payments_date ON public.payments(payment_date);
CREATE INDEX IF NOT EXISTS idx_payments_invoice_id ON public.payments(invoice_id);
CREATE INDEX IF NOT EXISTS idx_fee_structures_academic_year ON public.fee_structures(academic_year_id);

-- Communication Indexes (messages, announcements exist)
-- ERROR: recipient_id column is in message_recipients, not messages. Commenting out.
-- CREATE INDEX IF NOT EXISTS idx_messages_recipient_read ON public.messages(recipient_id, read_at);

CREATE INDEX IF NOT EXISTS idx_messages_sender_created ON public.messages(sender_id, created_at);
CREATE INDEX IF NOT EXISTS idx_announcements_tenant_date ON public.announcements(tenant_id, created_at);

-- Integration & System Indexes (integrations, audit_logs exist)
-- ERROR: integrations table created in later migration (09). Commenting out to fix dependency.
-- CREATE INDEX IF NOT EXISTS idx_integrations_provider_tenant ON public.integrations(provider, tenant_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_date ON public.audit_logs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant_action ON public.audit_logs(tenant_id, action);

-- Analytics Helper View (FIXED - students.status -> students.current_status)
CREATE MATERIALIZED VIEW IF NOT EXISTS public.mv_student_statistics AS
SELECT 
    tenant_id,
    COUNT(*) as total_students,
    COUNT(*) FILTER (WHERE current_status = 'active') as active_students,
    COUNT(*) FILTER (WHERE gender = 'Male') as male_students,
    COUNT(*) FILTER (WHERE gender = 'Female') as female_students,
    NOW() as last_updated
FROM public.students
GROUP BY tenant_id;

CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_student_stats_tenant ON public.mv_student_statistics(tenant_id);

-- Function to refresh the materialized view
CREATE OR REPLACE FUNCTION public.refresh_student_stats()
RETURNS TRIGGER AS $$
BEGIN
    REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_student_statistics;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Trigger to refresh stats (commented out to avoid high load)
-- CREATE TRIGGER refresh_stats_trigger
-- AFTER INSERT OR UPDATE OR DELETE ON public.students
-- FOR EACH STATEMENT
-- EXECUTE FUNCTION public.refresh_student_stats();

COMMENT ON MATERIALIZED VIEW public.mv_student_statistics IS 'Cached statistics for students by tenant';
