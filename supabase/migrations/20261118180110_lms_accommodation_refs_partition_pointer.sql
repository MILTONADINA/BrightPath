-- FR-004 (feature 66, BP-BLUEPRINT-0628-001) and feature 71 ("the attempt
-- references the approved accommodation version by opaque id"): an ordinary LMS
-- row may hold only a pointer into lms_accommodation_partitions, never a free-text
-- accommodation reference that could carry the accommodation itself.
-- lms_assignment_policy_versions.accommodation_rule_ref and
-- lms_quiz_policy_versions.accommodation_policy_ref become uuid foreign keys to
-- lms_accommodation_partitions(id).
-- Precondition (fail closed, no silent rewrite): every existing value must already
-- be the id of an accommodation partition row of the same tenant; otherwise the
-- migration aborts and names the table, so an operator re-binds the rows first.
-- ALTER COLUMN TYPE does not fire the append-only row triggers.
BEGIN;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.lms_assignment_policy_versions v
     WHERE NOT EXISTS (
       SELECT 1 FROM public.lms_accommodation_partitions p
        WHERE p.id::text = v.accommodation_rule_ref AND p.tenant_id = v.tenant_id)
  ) THEN
    RAISE EXCEPTION 'lms_assignment_policy_versions.accommodation_rule_ref holds a value that is not a same-tenant lms_accommodation_partitions id';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.lms_quiz_policy_versions v
     WHERE NOT EXISTS (
       SELECT 1 FROM public.lms_accommodation_partitions p
        WHERE p.id::text = v.accommodation_policy_ref AND p.tenant_id = v.tenant_id)
  ) THEN
    RAISE EXCEPTION 'lms_quiz_policy_versions.accommodation_policy_ref holds a value that is not a same-tenant lms_accommodation_partitions id';
  END IF;
END;
$$;

ALTER TABLE public.lms_assignment_policy_versions
  DROP CONSTRAINT IF EXISTS lms_assignment_policy_versions_accommodation_rule_ref_check;
ALTER TABLE public.lms_assignment_policy_versions
  ALTER COLUMN accommodation_rule_ref TYPE uuid USING accommodation_rule_ref::uuid;
ALTER TABLE public.lms_assignment_policy_versions
  ADD CONSTRAINT lms_assignment_policy_versions_accommodation_fk FOREIGN KEY (accommodation_rule_ref) REFERENCES public.lms_accommodation_partitions (id) ON DELETE RESTRICT;
CREATE INDEX IF NOT EXISTS lms_assignment_policy_versions_accommodation_idx
  ON public.lms_assignment_policy_versions (accommodation_rule_ref);

ALTER TABLE public.lms_quiz_policy_versions
  DROP CONSTRAINT IF EXISTS lms_quiz_policy_versions_accommodation_policy_ref_check;
ALTER TABLE public.lms_quiz_policy_versions
  ALTER COLUMN accommodation_policy_ref TYPE uuid USING accommodation_policy_ref::uuid;
ALTER TABLE public.lms_quiz_policy_versions
  ADD CONSTRAINT lms_quiz_policy_versions_accommodation_fk FOREIGN KEY (accommodation_policy_ref) REFERENCES public.lms_accommodation_partitions (id) ON DELETE RESTRICT;
CREATE INDEX IF NOT EXISTS lms_quiz_policy_versions_accommodation_idx
  ON public.lms_quiz_policy_versions (accommodation_policy_ref);

COMMIT;
