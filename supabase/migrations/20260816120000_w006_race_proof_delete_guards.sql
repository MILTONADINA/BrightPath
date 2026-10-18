-- W006: make financial/academic dependents the final, race-proof delete guard.
ALTER TABLE public.alumni_contributions
  DROP CONSTRAINT IF EXISTS alumni_contributions_alumni_id_fkey;
ALTER TABLE public.alumni_contributions
  ADD CONSTRAINT alumni_contributions_alumni_id_fkey
  FOREIGN KEY (alumni_id) REFERENCES public.alumni(id)
  ON DELETE RESTRICT ON UPDATE NO ACTION;

ALTER TABLE public.assignment_submissions
  DROP CONSTRAINT IF EXISTS assignment_submissions_assignment_id_fkey;
ALTER TABLE public.assignment_submissions
  ADD CONSTRAINT assignment_submissions_assignment_id_fkey
  FOREIGN KEY (assignment_id) REFERENCES public.lms_assignments(id)
  ON DELETE RESTRICT ON UPDATE NO ACTION;

ALTER TABLE public.competency_assessments
  DROP CONSTRAINT IF EXISTS competency_assessments_unit_id_fkey;
ALTER TABLE public.competency_assessments
  ADD CONSTRAINT competency_assessments_unit_id_fkey
  FOREIGN KEY (unit_id) REFERENCES public.competency_units(id)
  ON DELETE RESTRICT ON UPDATE NO ACTION;

-- The assignment table shipped without foreign keys. Remove existing orphan or
-- cross-tenant links before enforcing the relationships that workload assumes.
DELETE FROM public.tvet_unit_instructor_assignments AS assignment
WHERE NOT EXISTS (
  SELECT 1 FROM public.competency_units AS unit
  WHERE unit.id = assignment.competency_unit_id
    AND unit.tenant_id = assignment.tenant_id
)
OR NOT EXISTS (
  SELECT 1 FROM public.staff AS instructor
  WHERE instructor.id = assignment.instructor_id
    AND instructor.tenant_id = assignment.tenant_id
);

ALTER TABLE public.tvet_unit_instructor_assignments
  DROP CONSTRAINT IF EXISTS tvet_unit_instructor_assignments_unit_id_fkey;
ALTER TABLE public.tvet_unit_instructor_assignments
  ADD CONSTRAINT tvet_unit_instructor_assignments_unit_id_fkey
  FOREIGN KEY (competency_unit_id) REFERENCES public.competency_units(id)
  ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE public.tvet_unit_instructor_assignments
  DROP CONSTRAINT IF EXISTS tvet_unit_instructor_assignments_instructor_id_fkey;
ALTER TABLE public.tvet_unit_instructor_assignments
  ADD CONSTRAINT tvet_unit_instructor_assignments_instructor_id_fkey
  FOREIGN KEY (instructor_id) REFERENCES public.staff(id)
  ON DELETE RESTRICT ON UPDATE NO ACTION;
