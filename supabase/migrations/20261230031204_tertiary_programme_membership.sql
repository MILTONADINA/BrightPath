BEGIN;
ALTER TABLE public.student_program_enrollments
  ADD COLUMN tertiary_enrolment_id uuid UNIQUE,
  ADD COLUMN start_date date,
  ADD COLUMN end_date date,
  ADD CONSTRAINT student_program_tertiary_scope FOREIGN KEY (tertiary_enrolment_id)
    REFERENCES public.tertiary_enrolments(id),
  ADD CONSTRAINT student_program_tertiary_dates CHECK (tertiary_enrolment_id IS NULL OR
    (start_date IS NOT NULL AND (end_date IS NULL OR end_date >= start_date)));
CREATE UNIQUE INDEX student_program_one_live_commit
  ON public.student_program_enrollments(tenant_id, student_id, program_id)
  WHERE tertiary_enrolment_id IS NOT NULL AND status = 'active';
COMMIT;
