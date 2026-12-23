-- Feature 01, clause PPS-7 (audit J004): the database backstop for the
-- two-person publication policy. The CHECK added by
-- 20261223013000_publication_policy_drafter compares only the two stored values,
-- so a writer holding the backend's credential could change or erase drafted_by
-- in the statement that signs, or sign a row that records no drafter. A row
-- trigger refuses both, for every role:
--   drafter_immutable   drafted_by changes on an existing row
--   drafter_unrecorded  a signature is set or replaced on a row with no drafter
-- Self-signing stays refused by academic_publication_policies_two_person.
-- Additive: no row, column, policy or grant on the table changes. Signed rows
-- that have no drafter stay as they are and can still be superseded.
-- Limit: the database cannot know who acted, so a writer that inserts a new row
-- with an invented drafter is not detected here.
-- Loading such signed rows back with triggers enabled (a data-only restore) is
-- refused; restore with triggers disabled, as a schema-and-data restore does.
-- Forward recovery: a new migration that runs DROP TRIGGER IF EXISTS
--   academic_publication_policies_two_person_guard ON
--   public.academic_publication_policies and then DROP FUNCTION IF EXISTS
--   public.bpa_policy_two_person_guard(). No data is lost.
BEGIN;

CREATE OR REPLACE FUNCTION public.bpa_policy_two_person_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  signature_changes boolean := true;
BEGIN
  -- OLD exists only on UPDATE, so it is read only inside this branch.
  IF TG_OP = 'UPDATE' THEN
    IF NEW.drafted_by IS DISTINCT FROM OLD.drafted_by THEN
      RAISE EXCEPTION 'academic_publication_policies.drafter_immutable'
        USING ERRCODE = 'check_violation';
    END IF;
    signature_changes := NEW.signed_by IS DISTINCT FROM OLD.signed_by
      OR NEW.signed_at IS DISTINCT FROM OLD.signed_at;
  END IF;
  IF NEW.drafted_by IS NULL AND NEW.signed_by IS NOT NULL AND signature_changes
  THEN
    RAISE EXCEPTION 'academic_publication_policies.drafter_unrecorded'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.bpa_policy_two_person_guard()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS academic_publication_policies_two_person_guard
  ON public.academic_publication_policies;
CREATE TRIGGER academic_publication_policies_two_person_guard
  BEFORE INSERT OR UPDATE ON public.academic_publication_policies
  FOR EACH ROW EXECUTE FUNCTION public.bpa_policy_two_person_guard();

COMMIT;
