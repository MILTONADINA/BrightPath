-- INV-CONC-001: serialize one attendance state per tenant/student/day.
-- Fail closed if legacy duplicates exist: silently selecting a winner could
-- discard conflicting attendance history. Owners must adjudicate any reported
-- duplicate rows before applying this migration.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.hostel_attendance
    GROUP BY tenant_id, student_id, date
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION
      'hostel_attendance contains duplicate (tenant_id, student_id, date) rows';
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS hostel_attendance_tenant_student_date_uidx
  ON public.hostel_attendance (tenant_id, student_id, date);
