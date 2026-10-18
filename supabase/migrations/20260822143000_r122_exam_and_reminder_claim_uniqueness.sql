-- R122 / INV-CONC-001 + INV-CONC-002
-- Owner apply action: audit and reconcile every duplicate reported by the
-- preflight below before applying this migration to a shared environment.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.university_exam_registrations
    WHERE exam_period_id IS NOT NULL
      AND course_registration_id IS NOT NULL
    GROUP BY tenant_id, exam_period_id, course_registration_id
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION
      'duplicate university exam registrations block R122 unique index';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.university_exam_timetable
    WHERE exam_period_id IS NOT NULL
      AND course_offering_id IS NOT NULL
    GROUP BY tenant_id, exam_period_id, course_offering_id
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION
      'duplicate university exam timetable rows block R122 unique index';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.fee_reminder_logs
    WHERE status = 'queued'
      AND invoice_id IS NOT NULL
      AND student_id IS NOT NULL
    GROUP BY tenant_id, invoice_id, student_id, channel
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION
      'duplicate queued fee reminders block R122 unique index';
  END IF;
END
$$;

CREATE UNIQUE INDEX IF NOT EXISTS
  university_exam_registrations_period_course_key
  ON public.university_exam_registrations
    (tenant_id, exam_period_id, course_registration_id)
  WHERE exam_period_id IS NOT NULL
    AND course_registration_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS
  university_exam_timetable_period_course_key
  ON public.university_exam_timetable
    (tenant_id, exam_period_id, course_offering_id)
  WHERE exam_period_id IS NOT NULL
    AND course_offering_id IS NOT NULL;

-- Only an in-flight claim is exclusive. Once it reaches sent/failed, a later
-- deliberate reminder may claim the same invoice/channel again.
CREATE UNIQUE INDEX IF NOT EXISTS fee_reminder_logs_queued_delivery_key
  ON public.fee_reminder_logs (tenant_id, invoice_id, student_id, channel)
  WHERE status = 'queued'
    AND invoice_id IS NOT NULL
    AND student_id IS NOT NULL;
