-- Data rights (feature 83 FR-013, feature 07 Data Protection), follow-up to
-- 20261128103000_clinic_visit_erasure_restriction: a restricted clinic visit is
-- frozen fully. The independent verification of 20261128103000 (finding C2,
-- docs/evidence/gdpr-clinical-erasure-verification-20261128.md) showed that an
-- ordinary UPDATE could still set attended_by to another user, that any UPDATE
-- (a no-op included) moved updated_at through trigger_set_updated_at_clinic_visits,
-- and that new clinic_visit_items, clinic_visit_intents and clinic_visit_versions
-- rows could still be written for a restricted visit.
--
-- This file:
--  1. replaces the body of public.clinic_visits_restriction_freeze(), the
--     function both restriction triggers of 20261128103000 run. A DELETE of a
--     restricted visit is still refused. An UPDATE is refused unless it is the
--     ON DELETE SET NULL of clinic_visits_attended_by_fkey: attended_by goes
--     from a user to NULL, no other column changes, and that users row no
--     longer exists (the foreign-key action runs after the users row is gone, so
--     erasing or deleting the attending user is never blocked). Every other
--     UPDATE, a no-op or attended_by set to another user included, is refused.
--  2. recreates trigger_set_updated_at_clinic_visits with
--     WHEN (OLD.restricted_at IS NULL), so updated_at of a restricted visit does
--     not move, not even on the foreign-key SET NULL. An ordinary visit keeps
--     the trigger exactly as before (same function, public.set_updated_at()).
--  3. adds public.clinic_visit_restricted_child_guard() and BEFORE row triggers
--     that refuse a new clinic_visit_versions or clinic_visit_intents row, and a
--     new, changed or removed clinic_visit_items row, for a restricted visit.
--     The guard reads the visit FOR SHARE, so it waits for a concurrent
--     restriction to commit and then sees it. It reads restriction_reason,
--     which clinic_visits_restriction_pair makes non-null exactly when
--     restricted_at is set; no function in public names restricted_at, so no
--     function can be mistaken for (or become) a writer of the marker.
--
-- No append-only guard is dropped, weakened or bypassed: the versions and
-- intents BEFORE UPDATE OR DELETE and BEFORE TRUNCATE triggers are untouched,
-- and the new triggers only add refusals. There is no session-setting, role or
-- trigger-depth exemption. RLS on clinic_visits, clinic_visit_items,
-- clinic_visit_versions and clinic_visit_intents is untouched (still enabled).
-- Static statements only (no DO block, no EXECUTE).
--
-- Forward recovery: non-additive (it replaces a function body and recreates an
-- existing trigger). Reversal is a new migration that, in this order, removes
-- the triggers clinic_visit_items_restriction_guard,
-- clinic_visit_intents_restriction_guard and clinic_visit_versions_restriction_guard,
-- then the function clinic_visit_restricted_child_guard(), recreates
-- trigger_set_updated_at_clinic_visits without its WHEN condition, and restores
-- the 20261128103000 body of clinic_visits_restriction_freeze(). Doing so
-- re-opens attended_by and updated_at of restricted visits to ordinary writes,
-- so it is a restriction-weakening decision and needs the same explicit,
-- audited approval as lifting a restriction. No row is written by this file.

BEGIN;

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
  -- The one change a restricted visit admits: the ON DELETE SET NULL of
  -- clinic_visits_attended_by_fkey, after the attending users row is gone.
  IF OLD.attended_by IS NOT NULL
     AND NEW.attended_by IS NULL
     AND (pg_catalog.to_jsonb(NEW) OPERATOR(pg_catalog.-) 'attended_by')
         IS NOT DISTINCT FROM
         (pg_catalog.to_jsonb(OLD) OPERATOR(pg_catalog.-) 'attended_by')
     AND NOT EXISTS (
       SELECT 1 FROM public.users AS u
        WHERE u.id OPERATOR(pg_catalog.=) OLD.attended_by
     ) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'clinic_visits.restricted'
    USING ERRCODE = 'check_violation', DETAIL = 'update_refused';
END;
$$;

REVOKE ALL ON FUNCTION public.clinic_visits_restriction_freeze() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trigger_set_updated_at_clinic_visits ON public.clinic_visits;
CREATE TRIGGER trigger_set_updated_at_clinic_visits
  BEFORE UPDATE ON public.clinic_visits
  FOR EACH ROW
  WHEN (OLD.restricted_at IS NULL)
  EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.clinic_visit_restricted_child_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  visit uuid;
  held text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    visit := NEW.visit_id;
  ELSE
    visit := OLD.visit_id;
  END IF;
  SELECT cv.restriction_reason INTO held
    FROM public.clinic_visits AS cv
   WHERE cv.id OPERATOR(pg_catalog.=) visit
     FOR SHARE;
  IF held IS NULL AND TG_OP = 'UPDATE'
     AND NEW.visit_id IS DISTINCT FROM OLD.visit_id THEN
    SELECT cv.restriction_reason INTO held
      FROM public.clinic_visits AS cv
     WHERE cv.id OPERATOR(pg_catalog.=) NEW.visit_id
       FOR SHARE;
  END IF;
  IF held IS NOT NULL THEN
    RAISE EXCEPTION 'clinic_visits.restricted'
      USING ERRCODE = 'check_violation', DETAIL = 'history_write_refused';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.clinic_visit_restricted_child_guard() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS clinic_visit_versions_restriction_guard ON public.clinic_visit_versions;
CREATE TRIGGER clinic_visit_versions_restriction_guard
  BEFORE INSERT ON public.clinic_visit_versions
  FOR EACH ROW EXECUTE FUNCTION public.clinic_visit_restricted_child_guard();

DROP TRIGGER IF EXISTS clinic_visit_intents_restriction_guard ON public.clinic_visit_intents;
CREATE TRIGGER clinic_visit_intents_restriction_guard
  BEFORE INSERT ON public.clinic_visit_intents
  FOR EACH ROW EXECUTE FUNCTION public.clinic_visit_restricted_child_guard();

DROP TRIGGER IF EXISTS clinic_visit_items_restriction_guard ON public.clinic_visit_items;
CREATE TRIGGER clinic_visit_items_restriction_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public.clinic_visit_items
  FOR EACH ROW EXECUTE FUNCTION public.clinic_visit_restricted_child_guard();

COMMIT;
