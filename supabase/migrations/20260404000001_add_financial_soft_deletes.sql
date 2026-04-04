-- Add deleted_at to financial models that are missing soft delete
-- Required for: refunds, payment_plans, payment_installments

ALTER TABLE public.refunds
ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ(6);

ALTER TABLE public.payment_plans
ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ(6);

ALTER TABLE public.payment_installments
ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ(6);

-- Add missing indexes
CREATE INDEX IF NOT EXISTS idx_students_status ON public.students (current_status);
CREATE INDEX IF NOT EXISTS idx_student_enrollments_class ON public.student_enrollments (class_section_id);
