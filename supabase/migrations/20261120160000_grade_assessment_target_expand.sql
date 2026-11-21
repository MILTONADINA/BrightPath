-- Expand step of feature-02 line 190 ("copy into versioned tables, switch reads, then contract"):
-- a defined assessment (public.assessment_definitions, BP-ASSESSMENT-DEFINE-001) is a gradable
-- target. The five grade-lifecycle tables of 20261110124413_01_academic_publication.sql carried
-- assessment_id REFERENCES public.assessments(id), so a definition id was rejected by the database.
-- The single FK is replaced by integrity that admits an id present in EITHER store, in the SAME
-- tenant AND school leaf as the grade row, and refuses every other id; a delete of a referenced
-- assessments or assessment_definitions row stays refused (the old ON DELETE RESTRICT).
-- No SECURITY DEFINER: the triggers run as the writing role (service_role bypasses RLS; anon and
-- authenticated have no access to these tables). RLS is untouched.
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
SET search_path = ''
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.assessment_definitions d
    WHERE d.id = NEW.assessment_id
      AND d.tenant_id = NEW.tenant_id
      AND d.organization_id = NEW.organization_id
  ) OR EXISTS (
    SELECT 1 FROM public.assessments a
    WHERE a.id = NEW.assessment_id
      AND a.tenant_id = NEW.tenant_id
      AND a.organization_id = NEW.organization_id
  ) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'assessment % is not a gradable target of this tenant and school', NEW.assessment_id
    USING ERRCODE = 'foreign_key_violation';
END;
$$;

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
DROP TRIGGER IF EXISTS grade_target_delete_guard ON public.assessment_definitions;
CREATE TRIGGER grade_target_delete_guard BEFORE DELETE ON public.assessment_definitions
  FOR EACH ROW EXECUTE FUNCTION public.bpa_grade_target_delete_guard();

COMMIT;
