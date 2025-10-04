-- Add missing indexes on foreign keys for performance (DB-002, DB-004, DB-005)
CREATE INDEX IF NOT EXISTS idx_profiles_tenant_id ON public.profiles(tenant_id);
CREATE INDEX IF NOT EXISTS idx_profiles_school_id ON public.profiles(school_id);
CREATE INDEX IF NOT EXISTS idx_students_profile_id ON public.students(profile_id);
CREATE INDEX IF NOT EXISTS idx_invoices_student_id ON public.invoices(student_id);
CREATE INDEX IF NOT EXISTS idx_invoices_term_id ON public.invoices(term_id);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON public.invoices(status);
CREATE INDEX IF NOT EXISTS idx_payments_invoice_id ON public.payments(invoice_id);
CREATE INDEX IF NOT EXISTS idx_grades_assessment_id ON public.grades(assessment_id);
CREATE INDEX IF NOT EXISTS idx_grades_student_id ON public.grades(student_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_student_id ON public.enrollments(student_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_class_section_id ON public.enrollments(class_section_id);
CREATE INDEX IF NOT EXISTS idx_subscription_invoices_tenant_id ON public.subscription_invoices(tenant_id);
CREATE INDEX IF NOT EXISTS idx_subscription_invoices_organization_id ON public.subscription_invoices(organization_id);
CREATE INDEX IF NOT EXISTS idx_subscription_invoices_status ON public.subscription_invoices(status);
CREATE INDEX IF NOT EXISTS idx_activities_tenant_id ON public.activities(tenant_id);
CREATE INDEX IF NOT EXISTS idx_activities_entity_type_entity_id ON public.activities(entity_type, entity_id);

-- Add composite indexes for common query patterns (PERF-001, PERF-002)
CREATE INDEX IF NOT EXISTS idx_invoices_student_status ON public.invoices(student_id, status);
CREATE INDEX IF NOT EXISTS idx_grades_student_assessment ON public.grades(student_id, assessment_id);
CREATE INDEX IF NOT EXISTS idx_attendance_records_student_session ON public.attendance_records(student_id, session_id);

-- Add RPC function for atomic payment recording to fix race conditions (FIN-002)
CREATE OR REPLACE FUNCTION public.record_payment_atomic(
  p_invoice_id uuid,
  p_amount numeric,
  p_payment_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_invoice_total numeric;
  v_invoice_paid numeric;
  v_new_paid numeric;
  v_new_status invoice_status;
BEGIN
  -- Lock the invoice row
  SELECT total_amount, paid_amount
  INTO v_invoice_total, v_invoice_paid
  FROM invoices
  WHERE id = p_invoice_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invoice not found');
  END IF;

  -- Calculate new paid amount
  v_new_paid := COALESCE(v_invoice_paid, 0) + p_amount;

  -- Determine new status
  IF v_new_paid >= v_invoice_total THEN
    v_new_status := 'paid'::invoice_status;
  ELSIF v_new_paid > 0 THEN
    v_new_status := 'partial'::invoice_status;
  ELSE
    v_new_status := 'pending'::invoice_status;
  END IF;

  -- Update invoice
  UPDATE invoices
  SET 
    paid_amount = v_new_paid,
    status = v_new_status,
    updated_at = now()
  WHERE id = p_invoice_id;

  RETURN jsonb_build_object(
    'success', true,
    'paid_amount', v_new_paid,
    'status', v_new_status
  );
END;
$$;

-- Add rate limiting table for API operations (SEC-004)
CREATE TABLE IF NOT EXISTS public.rate_limit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  operation_key text NOT NULL,
  user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  ip_address text
);

CREATE INDEX IF NOT EXISTS idx_rate_limit_tenant_op_time ON public.rate_limit_log(tenant_id, operation_key, created_at);

ALTER TABLE public.rate_limit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins view rate limits"
ON public.rate_limit_log
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "System insert rate limits"
ON public.rate_limit_log
FOR INSERT
TO authenticated
WITH CHECK (true);