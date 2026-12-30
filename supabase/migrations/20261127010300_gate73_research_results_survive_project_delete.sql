-- Gate [73] part 5 (INV-TENANCY-030, feature 77 FR-013/FR-016, feature 14
-- FR-015): research_results and research_review_receipts survive project
-- deletion and are append-only.
--
-- Feature 77 data model: research_results is "Immutable"; FR-016 "issue an
-- immutable research result"; FR-013 "review and receipt states and deadlines
-- MUST be durable and independently recoverable"; "deletion requests respect
-- statutory retention of results". The creating migrations
-- (20261110124241_research_results, 20261110124350_research_review_receipts)
-- declared project_id ON DELETE CASCADE to research_projects, and receipts'
-- appointment_id ON DELETE CASCADE to examiner_appointments (itself cascading
-- from research_projects). DELETE /research-projects/:id hard-deletes the
-- project (research-project-delete.helper.ts), so it erased every result and
-- review receipt of that project.
--
-- This migration:
--   1. re-creates those three foreign keys with ON DELETE RESTRICT, so a project
--      (or an examiner appointment) that has a result or a review receipt cannot
--      be deleted; the backend maps the refusal to 409 Conflict;
--   2. adds BEFORE UPDATE OR DELETE and BEFORE TRUNCATE triggers whose function
--      raises, so no row of either table is ever changed or removed. No backend
--      path updates or deletes them directly (gate 73 part 3 classification).
--
-- Parent deletes: both tables still cascade from tenants. The DELETE trigger has
-- no bypass, so a tenant hard delete with such rows is refused, exactly like the
-- accepted feature 14 history tables tenant_config_versions and
-- membership_end_events. No backend non-test path hard-deletes a tenant.
--
-- Static DDL only (no DO, no EXECUTE). No data is changed; the re-created
-- foreign keys reference the same columns, so existing rows already satisfy
-- them.
--
-- Restore path: forward-only. To revert, a later migration drops the four
-- triggers (research_results_append_only, research_results_no_truncate,
-- research_review_receipts_append_only, research_review_receipts_no_truncate)
-- and public.bp_research_history_append_only(), and re-creates the three
-- foreign keys with ON DELETE CASCADE. No row is altered, so reverting loses no
-- data.
BEGIN;

ALTER TABLE public.research_results
  DROP CONSTRAINT IF EXISTS research_results_project_id_fkey;
ALTER TABLE public.research_results
  ADD CONSTRAINT research_results_project_id_fkey
    FOREIGN KEY (project_id) REFERENCES public.research_projects(id) ON DELETE RESTRICT;

ALTER TABLE public.research_review_receipts
  DROP CONSTRAINT IF EXISTS research_review_receipts_project_id_fkey;
ALTER TABLE public.research_review_receipts
  ADD CONSTRAINT research_review_receipts_project_id_fkey
    FOREIGN KEY (project_id) REFERENCES public.research_projects(id) ON DELETE RESTRICT;

ALTER TABLE public.research_review_receipts
  DROP CONSTRAINT IF EXISTS research_review_receipts_appointment_id_fkey;
ALTER TABLE public.research_review_receipts
  ADD CONSTRAINT research_review_receipts_appointment_id_fkey
    FOREIGN KEY (appointment_id) REFERENCES public.examiner_appointments(id) ON DELETE RESTRICT;

CREATE OR REPLACE FUNCTION public.bp_research_history_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'research_history.append_only'
    USING ERRCODE = 'check_violation', DETAIL = TG_TABLE_NAME || ':' || lower(TG_OP) || '_refused';
END;
$$;

REVOKE ALL ON FUNCTION public.bp_research_history_append_only() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS research_results_append_only ON public.research_results;
CREATE TRIGGER research_results_append_only
  BEFORE UPDATE OR DELETE ON public.research_results
  FOR EACH ROW EXECUTE FUNCTION public.bp_research_history_append_only();

DROP TRIGGER IF EXISTS research_results_no_truncate ON public.research_results;
CREATE TRIGGER research_results_no_truncate
  BEFORE TRUNCATE ON public.research_results
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_research_history_append_only();

DROP TRIGGER IF EXISTS research_review_receipts_append_only ON public.research_review_receipts;
CREATE TRIGGER research_review_receipts_append_only
  BEFORE UPDATE OR DELETE ON public.research_review_receipts
  FOR EACH ROW EXECUTE FUNCTION public.bp_research_history_append_only();

DROP TRIGGER IF EXISTS research_review_receipts_no_truncate ON public.research_review_receipts;
CREATE TRIGGER research_review_receipts_no_truncate
  BEFORE TRUNCATE ON public.research_review_receipts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_research_history_append_only();

COMMIT;
