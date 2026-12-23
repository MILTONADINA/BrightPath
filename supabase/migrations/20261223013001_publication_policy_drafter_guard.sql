-- Feature 01, clause PPS-7 (audit J004): database backstop for the two-person
-- rule. The CHECK academic_publication_policies_two_person compares only the
-- two values a row ends up with, so one statement that also rewrote drafted_by,
-- or a row with no drafter, could still be signed by any writer, service_role
-- included. This BEFORE row trigger refuses:
--   1. any change of drafted_by on an existing row, recorded or absent;
--   2. a row with no drafter becoming signed, or its signature being given to
--      another signer (signed_at and signed_by move together by
--      academic_publication_policies_signature_shape).
-- It judges the transition, not the state: a row signed before the drafter
-- column existed can still be superseded. A drafter signing its own draft is
-- still refused by the CHECK. Additive: no row is written and nothing that
-- existed is altered. Static statements only.
-- Forward recovery: a new migration that removes the trigger
--   academic_publication_policies_two_person_guard and then the function
--   academic_publication_policy_two_person_guard(). Doing so re-opens both
--   refusals above to direct writes; no stored data is lost.
BEGIN;

CREATE OR REPLACE FUNCTION public.academic_publication_policy_two_person_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.drafted_by IS DISTINCT FROM OLD.drafted_by THEN
      RAISE EXCEPTION 'academic_publication_policies.drafter_immutable'
        USING ERRCODE = 'check_violation';
    END IF;
    IF NEW.signed_by IS NOT DISTINCT FROM OLD.signed_by THEN
      RETURN NEW;
    END IF;
  END IF;
  IF NEW.signed_by IS NOT NULL AND NEW.drafted_by IS NULL THEN
    RAISE EXCEPTION 'academic_publication_policies.drafter_unrecorded'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.academic_publication_policy_two_person_guard()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS academic_publication_policies_two_person_guard
  ON public.academic_publication_policies;
CREATE TRIGGER academic_publication_policies_two_person_guard
  BEFORE INSERT OR UPDATE ON public.academic_publication_policies
  FOR EACH ROW
  EXECUTE FUNCTION public.academic_publication_policy_two_person_guard();

COMMIT;
