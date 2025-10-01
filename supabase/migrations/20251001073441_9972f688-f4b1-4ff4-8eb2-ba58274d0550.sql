-- Add dunning tracking to invoices
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS last_reminder_sent_at timestamptz;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS reminder_count integer DEFAULT 0;

-- Create function to find overdue invoices
CREATE OR REPLACE FUNCTION get_overdue_invoices(days_overdue integer DEFAULT 7)
RETURNS TABLE (
  invoice_id uuid,
  student_id uuid,
  tenant_id uuid,
  total_amount numeric,
  paid_amount numeric,
  balance numeric,
  due_date date,
  days_past_due integer,
  student_name text,
  guardian_phone text,
  guardian_email text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    i.id as invoice_id,
    i.student_id,
    p.tenant_id,
    i.total_amount,
    i.paid_amount,
    (i.total_amount - COALESCE(i.paid_amount, 0)) as balance,
    i.due_date,
    (CURRENT_DATE - i.due_date) as days_past_due,
    p.full_name as student_name,
    s.guardian_phone,
    s.guardian_email
  FROM invoices i
  JOIN students s ON s.id = i.student_id
  JOIN profiles p ON p.id = s.profile_id
  WHERE i.status = 'pending'::invoice_status
    AND i.due_date < CURRENT_DATE
    AND (CURRENT_DATE - i.due_date) >= days_overdue
    AND (i.total_amount - COALESCE(i.paid_amount, 0)) > 0
  ORDER BY i.due_date ASC;
$$;

COMMENT ON FUNCTION get_overdue_invoices IS 'Returns invoices that are overdue by specified days with student/guardian info for dunning';