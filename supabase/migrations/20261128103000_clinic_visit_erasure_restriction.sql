-- Data rights (feature 83 FR-013, feature 07 Data Protection), owner decision
-- 2026-11-28: an erasure of a learner whose clinic visits carry guarded history
-- completes by RESTRICTING those visits instead of deleting them.
--
-- Why: deleting a clinic_visits row cascades into clinic_visit_versions
-- (20261110124007) and clinic_visit_intents (20261110124247), whose BEFORE
-- UPDATE OR DELETE triggers always raise, so the erasure rolled back. Feature
-- 07 says of a minor's health data "history retained, never cascade-deleted"
-- and names the release-1 interim as "holding the record restricted". Neither
-- guard is weakened, dropped or bypassed here, and clinic_visit_versions is not
-- altered.
--
-- This file:
--  1. adds the restriction marker to clinic_visits: restricted_at and
--     restriction_reason, set together or not at all, with one closed reason
--     value. Every backend read of clinic visits predicates restricted_at IS NULL
--     (Prisma uses service_role and bypasses RLS).
--  2. freezes a restricted visit: once restricted_at is set, an UPDATE that
--     changes any column other than attended_by is refused, so no ordinary write
--     (and no write at all) can clear the restriction or change the record, and
--     a DELETE of it is refused. attended_by stays writable only because its
--     foreign key to users is ON DELETE SET NULL (baseline), which must keep
--     working when a staff user is deleted. Lifting a restriction is an explicit,
--     audited decision that no operation implements yet; it needs its own
--     reviewed migration, never a session setting or role exemption.
--  3. adds the BEFORE TRUNCATE guard INV-TENANCY-030 requires of append-only
--     history to clinic_visit_versions and clinic_visit_intents, reusing
--     public.bp_history_no_truncate_guard() from
--     20261127020000_gate73_history_no_truncate_guards (same trigger naming).
--
-- Static statements only (no DO block, no EXECUTE). RLS on clinic_visits,
-- clinic_visit_versions and clinic_visit_intents is untouched (still enabled).
--
-- Forward recovery: additive. Reversal is a new migration that, in this order,
-- drops the triggers clinic_visit_intents_no_truncate and
-- clinic_visit_versions_no_truncate, the triggers clinic_visits_restriction_freeze
-- and clinic_visits_restriction_no_delete, the function
-- clinic_visits_restriction_freeze(), the constraint
-- clinic_visits_restriction_pair, then the columns restriction_reason and
-- restricted_at. Dropping the columns un-restricts every restricted visit and
-- makes it readable again, so it is itself a restriction-lifting decision and
-- needs the same explicit, audited approval; export the restricted ids first.

BEGIN;

ALTER TABLE public.clinic_visits
  ADD COLUMN IF NOT EXISTS restricted_at timestamptz,
  ADD COLUMN IF NOT EXISTS restriction_reason text;

ALTER TABLE public.clinic_visits
  ADD CONSTRAINT clinic_visits_restriction_pair
  CHECK (
    (restricted_at IS NULL AND restriction_reason IS NULL)
    OR (restricted_at IS NOT NULL
        AND restriction_reason IS NOT DISTINCT FROM 'ERASURE_GUARDED_HISTORY')
  );

CREATE OR REPLACE FUNCTION public.clinic_visits_restriction_freeze()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'clinic_visits.restricted'
      USING ERRCODE = 'check_violation', DETAIL = 'delete_refused';
  END IF;
  IF (pg_catalog.to_jsonb(NEW) OPERATOR(pg_catalog.-) 'attended_by')
     IS DISTINCT FROM
     (pg_catalog.to_jsonb(OLD) OPERATOR(pg_catalog.-) 'attended_by') THEN
    RAISE EXCEPTION 'clinic_visits.restricted'
      USING ERRCODE = 'check_violation', DETAIL = 'update_refused';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.clinic_visits_restriction_freeze() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS clinic_visits_restriction_freeze ON public.clinic_visits;
CREATE TRIGGER clinic_visits_restriction_freeze
  BEFORE UPDATE ON public.clinic_visits
  FOR EACH ROW
  WHEN (OLD.restricted_at IS NOT NULL)
  EXECUTE FUNCTION public.clinic_visits_restriction_freeze();

DROP TRIGGER IF EXISTS clinic_visits_restriction_no_delete ON public.clinic_visits;
CREATE TRIGGER clinic_visits_restriction_no_delete
  BEFORE DELETE ON public.clinic_visits
  FOR EACH ROW
  WHEN (OLD.restricted_at IS NOT NULL)
  EXECUTE FUNCTION public.clinic_visits_restriction_freeze();

DROP TRIGGER IF EXISTS clinic_visit_versions_no_truncate ON public.clinic_visit_versions;
CREATE TRIGGER clinic_visit_versions_no_truncate
  BEFORE TRUNCATE ON public.clinic_visit_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS clinic_visit_intents_no_truncate ON public.clinic_visit_intents;
CREATE TRIGGER clinic_visit_intents_no_truncate
  BEFORE TRUNCATE ON public.clinic_visit_intents
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

COMMIT;
