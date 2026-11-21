-- Expand step of feature-02 line 190 ("copy into versioned tables, switch reads, then contract"):
-- a defined assessment (public.assessment_definitions, BP-ASSESSMENT-DEFINE-001) is a gradable
-- target. The five grade-lifecycle tables of 20261110124413_01_academic_publication.sql carried
-- assessment_id REFERENCES public.assessments(id), so a definition id was rejected by the database.
-- The single FK is replaced by integrity that admits an id present in EITHER store, in the SAME
-- tenant AND school leaf as the grade row, and refuses every other id; a delete of a referenced
-- assessments or assessment_definitions row stays refused (the old ON DELETE RESTRICT).
--
-- Concurrency (the FK property this trigger replacement must keep): two sessions under READ
-- COMMITTED could otherwise both commit - a grade insert that saw the target and a delete of that
-- target that saw no grade row - leaving an orphan. A real FK closes this with row locks, so this
-- does the same: bpa_grade_target_exists takes FOR KEY SHARE on the referenced row, held until the
-- inserting transaction ends. A concurrent DELETE of that row then waits for it - PostgreSQL takes
-- the row's exclusive tuple lock before invoking the BEFORE ROW DELETE guard - and the guard's
-- check, a fresh READ COMMITTED statement, sees the grade row that just committed and refuses the
-- delete. In the other order the delete holds the row lock first, the insert's FOR KEY SHARE waits,
-- and the re-read finds the target gone: foreign_key_violation, exactly like the old FK.
-- Privilege of the lock: a locking clause (FOR KEY SHARE) requires UPDATE privilege, and this
-- migration's tables deliberately grant the backend only what it needs - service_role holds
-- SELECT, INSERT on the append-only assessment_definitions (20261110081422) and ALL on the legacy
-- assessments. Widening that to UPDATE just to take a lock would hand the backend a rewrite
-- privilege the append-only guard exists to deny, so bpa_grade_target_exists is SECURITY DEFINER
-- with a fixed search_path (the same choice 20261108210000_payment_reversal_money_binding_row_lock
-- records for its money guard): it runs with the owner's privilege, does nothing but lock and
-- answer whether the row is in the caller's tenant and school leaf, and stays non-executable by
-- client roles (REVOKE from PUBLIC, anon, authenticated below). The delete guard needs no lock and
-- stays SECURITY INVOKER, so it keeps reading the grade tables as the writing role. RLS is
-- untouched, and anon/authenticated have no access to any of these tables.
-- Not changed: public.grade_release_notification_claims (r122) is a legacy push-idempotency table
-- keyed (tenant_id, assessment_id, recipient_id) with an FK to assessments ON DELETE CASCADE; it is
-- written only by notification-grade-release-claim.helper.ts and is not on the feature-01 grade
-- lifecycle path (drafts, submission, review, publication, appeals).
--
-- ROLLBACK (manual; fails while any grade row references a definition id, which is correct):
--   DROP TRIGGER IF EXISTS grade_target_delete_guard ON public.assessments;
--   DROP TRIGGER IF EXISTS grade_target_delete_guard ON public.assessment_definitions;
--   DROP TRIGGER IF EXISTS grade_target_exists ON public.grade_versions;
--   DROP TRIGGER IF EXISTS grade_target_exists ON public.grade_publications;
--   DROP TRIGGER IF EXISTS grade_target_exists ON public.grade_current_projections;
--   DROP TRIGGER IF EXISTS grade_target_exists ON public.grade_conflicts;
--   DROP TRIGGER IF EXISTS grade_target_exists ON public.grade_appeals;
--   DROP FUNCTION IF EXISTS public.bpa_grade_target_exists();
--   DROP FUNCTION IF EXISTS public.bpa_grade_target_delete_guard();
--   ALTER TABLE public.grade_versions ADD CONSTRAINT grade_versions_assessment_id_fkey
--     FOREIGN KEY (assessment_id) REFERENCES public.assessments(id) ON DELETE RESTRICT;
--   (repeat the ADD CONSTRAINT <table>_assessment_id_fkey for grade_publications,
--    grade_current_projections, grade_conflicts and grade_appeals)
BEGIN;

ALTER TABLE public.grade_versions DROP CONSTRAINT IF EXISTS grade_versions_assessment_id_fkey;
ALTER TABLE public.grade_publications DROP CONSTRAINT IF EXISTS grade_publications_assessment_id_fkey;
ALTER TABLE public.grade_current_projections DROP CONSTRAINT IF EXISTS grade_current_projections_assessment_id_fkey;
ALTER TABLE public.grade_conflicts DROP CONSTRAINT IF EXISTS grade_conflicts_assessment_id_fkey;
ALTER TABLE public.grade_appeals DROP CONSTRAINT IF EXISTS grade_appeals_assessment_id_fkey;

CREATE OR REPLACE FUNCTION public.bpa_grade_target_exists()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- Row lock, exactly like a real foreign key: the lock is held until this transaction ends, so a
  -- concurrent DELETE of the referenced row waits here and a DELETE that committed first makes this
  -- re-read find no row and raise below. SECURITY DEFINER because the locking clause needs UPDATE
  -- and the writing role deliberately holds only SELECT + INSERT on assessment_definitions.
  PERFORM 1 FROM public.assessment_definitions d
   WHERE d.id = NEW.assessment_id
     AND d.tenant_id = NEW.tenant_id
     AND d.organization_id = NEW.organization_id
   FOR KEY SHARE;
  IF FOUND THEN
    RETURN NEW;
  END IF;
  PERFORM 1 FROM public.assessments a
   WHERE a.id = NEW.assessment_id
     AND a.tenant_id = NEW.tenant_id
     AND a.organization_id = NEW.organization_id
   FOR KEY SHARE;
  IF FOUND THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'assessment % is not a gradable target of this tenant and school', NEW.assessment_id
    USING ERRCODE = 'foreign_key_violation';
END;
$$;

-- DELETE guard: BEFORE DELETE, and that is already ordered correctly. PostgreSQL locks the row
-- (an exclusive tuple lock, which conflicts with FOR KEY SHARE) before it invokes a BEFORE ROW
-- DELETE trigger, so this guard runs only after any wait on an inserting transaction, and its check
-- is a fresh READ COMMITTED statement that sees the grade row that committed during the wait. It
-- needs no lock of its own, and it still refuses before anything else in the statement happens.
CREATE OR REPLACE FUNCTION public.bpa_grade_target_delete_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.grade_versions g WHERE g.tenant_id = OLD.tenant_id AND g.assessment_id = OLD.id)
    OR EXISTS (SELECT 1 FROM public.grade_publications g WHERE g.tenant_id = OLD.tenant_id AND g.assessment_id = OLD.id)
    OR EXISTS (SELECT 1 FROM public.grade_current_projections g WHERE g.tenant_id = OLD.tenant_id AND g.assessment_id = OLD.id)
    OR EXISTS (SELECT 1 FROM public.grade_conflicts g WHERE g.tenant_id = OLD.tenant_id AND g.assessment_id = OLD.id)
    OR EXISTS (SELECT 1 FROM public.grade_appeals g WHERE g.tenant_id = OLD.tenant_id AND g.assessment_id = OLD.id)
  THEN
    RAISE EXCEPTION 'assessment % is referenced by grade history and cannot be deleted', OLD.id
      USING ERRCODE = 'foreign_key_violation';
  END IF;
  RETURN OLD;
END;
$$;

REVOKE ALL ON FUNCTION public.bpa_grade_target_exists() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.bpa_grade_target_delete_guard() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS grade_target_exists ON public.grade_versions;
CREATE CONSTRAINT TRIGGER grade_target_exists AFTER INSERT OR UPDATE OF assessment_id, tenant_id, organization_id
  ON public.grade_versions DEFERRABLE INITIALLY IMMEDIATE
  FOR EACH ROW EXECUTE FUNCTION public.bpa_grade_target_exists();
DROP TRIGGER IF EXISTS grade_target_exists ON public.grade_publications;
CREATE CONSTRAINT TRIGGER grade_target_exists AFTER INSERT OR UPDATE OF assessment_id, tenant_id, organization_id
  ON public.grade_publications DEFERRABLE INITIALLY IMMEDIATE
  FOR EACH ROW EXECUTE FUNCTION public.bpa_grade_target_exists();
DROP TRIGGER IF EXISTS grade_target_exists ON public.grade_current_projections;
CREATE CONSTRAINT TRIGGER grade_target_exists AFTER INSERT OR UPDATE OF assessment_id, tenant_id, organization_id
  ON public.grade_current_projections DEFERRABLE INITIALLY IMMEDIATE
  FOR EACH ROW EXECUTE FUNCTION public.bpa_grade_target_exists();
DROP TRIGGER IF EXISTS grade_target_exists ON public.grade_conflicts;
CREATE CONSTRAINT TRIGGER grade_target_exists AFTER INSERT OR UPDATE OF assessment_id, tenant_id, organization_id
  ON public.grade_conflicts DEFERRABLE INITIALLY IMMEDIATE
  FOR EACH ROW EXECUTE FUNCTION public.bpa_grade_target_exists();
DROP TRIGGER IF EXISTS grade_target_exists ON public.grade_appeals;
CREATE CONSTRAINT TRIGGER grade_target_exists AFTER INSERT OR UPDATE OF assessment_id, tenant_id, organization_id
  ON public.grade_appeals DEFERRABLE INITIALLY IMMEDIATE
  FOR EACH ROW EXECUTE FUNCTION public.bpa_grade_target_exists();

DROP TRIGGER IF EXISTS grade_target_delete_guard ON public.assessments;
CREATE TRIGGER grade_target_delete_guard BEFORE DELETE ON public.assessments
  FOR EACH ROW EXECUTE FUNCTION public.bpa_grade_target_delete_guard();
-- assessment_definitions is append-only (20261110081422 created assessment_definitions_no_update
-- BEFORE UPDATE OR DELETE, raising 'academic structure versions are append-only'), so no definition
-- delete can reach this guard today. It is retained as defence-in-depth: the invariant "a definition
-- that a grade row targets is never removed" then survives any future relaxation of that rule, and
-- the same guard function covers both stores. The migration test applies the real preceding
-- migrations and asserts the observed behaviour (append-only refusal for every definition delete).
DROP TRIGGER IF EXISTS grade_target_delete_guard ON public.assessment_definitions;
CREATE TRIGGER grade_target_delete_guard BEFORE DELETE ON public.assessment_definitions
  FOR EACH ROW EXECUTE FUNCTION public.bpa_grade_target_delete_guard();

COMMIT;
