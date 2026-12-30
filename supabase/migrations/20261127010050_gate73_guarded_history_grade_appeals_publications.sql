-- Gate [73] part 5 (INV-TENANCY-030, feature 01 FR-010/FR-011/FR-012, feature 14
-- FR-015): guarded history for grade_appeals and grade_publications.
--
-- Both tables are academic history, but the backend legitimately writes a
-- declared transition into an existing row, so a blanket append-only trigger
-- would break the product:
--   grade_appeals       grade-appeal.service.ts decide(): one updateMany
--                       WHERE status = 'FILED' that records the decision.
--   grade_publications  grade-publication.service.ts publish(): marks the
--                       earlier publication superseded; withdraw(): records
--                       the withdrawal on the current publication.
-- Each table gets a BEFORE UPDATE OR DELETE guard that raises for every change
-- except those transitions, plus a BEFORE TRUNCATE guard. The guard compares
-- the whole row as jsonb minus the columns a transition MAY change, so a column
-- added later is immutable by default; the changeable columns are then checked
-- one by one with IS DISTINCT FROM. A row-identical UPDATE changes nothing and
-- is let through.
--
-- grade_appeals: the filing never changes. While status = 'FILED' and every
-- decision column is NULL, ONE update may set status to CONFIRMED, REMANDED or
-- CORRECTED together with reviewer_id, reviewer_conflict_declared,
-- decision_reason, next_review_notice, correction_version_id and decided_at
-- (FR-012: "the reviewer MAY confirm, remand or correct with reason and notice
-- of the next review path"). A second decision raises. No delete.
--
-- grade_publications: every column immutable except the one-time NULL -> value
-- of superseded_by_publication_id (never itself) on a publication that is not
-- withdrawn, or the one-time NULL -> value of withdrawn_at, withdrawn_by,
-- withdrawn_reason and withdrawal_notice on a publication that is not
-- superseded (FR-010 "the prior published value MUST remain immutable", FR-011
-- "withdraw ... without erasing history"). Not both in one statement. No delete.
--
-- Parent deletes: both tables reference tenants ON DELETE RESTRICT and their
-- other parents RESTRICT/NO ACTION, so no cascade reaches them; the DELETE guard
-- has no bypass (the accepted feature 14 history tables have none either).
--
-- Static DDL only (no DO, no EXECUTE). No data is changed.
--
-- Restore path: forward-only. To revert, a later migration runs
--   DROP TRIGGER grade_appeals_history_guard ON public.grade_appeals;
--   DROP TRIGGER grade_appeals_no_truncate ON public.grade_appeals;
--   DROP TRIGGER grade_publications_history_guard ON public.grade_publications;
--   DROP TRIGGER grade_publications_no_truncate ON public.grade_publications;
--   DROP FUNCTION public.bp_grade_appeals_history_guard();
--   DROP FUNCTION public.bp_grade_publications_history_guard();
-- No table, column or row is altered, so reverting loses no data.
BEGIN;

CREATE OR REPLACE FUNCTION public.bp_grade_appeals_history_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  decision_columns CONSTANT text[] := ARRAY[
    'status', 'reviewer_id', 'reviewer_conflict_declared', 'decision_reason',
    'next_review_notice', 'correction_version_id', 'decided_at'
  ];
BEGIN
  IF TG_OP <> 'UPDATE' THEN
    RAISE EXCEPTION 'grade_appeals.history_guard'
      USING ERRCODE = 'check_violation', DETAIL = lower(TG_OP) || '_refused';
  END IF;
  IF to_jsonb(NEW) = to_jsonb(OLD) THEN
    RETURN NEW;
  END IF;
  IF (to_jsonb(NEW) - decision_columns) IS DISTINCT FROM (to_jsonb(OLD) - decision_columns) THEN
    RAISE EXCEPTION 'grade_appeals.history_guard'
      USING ERRCODE = 'check_violation', DETAIL = 'filing_immutable';
  END IF;
  IF OLD.status IS DISTINCT FROM 'FILED'
     OR OLD.reviewer_id IS NOT NULL
     OR OLD.reviewer_conflict_declared IS NOT NULL
     OR OLD.decision_reason IS NOT NULL
     OR OLD.next_review_notice IS NOT NULL
     OR OLD.correction_version_id IS NOT NULL
     OR OLD.decided_at IS NOT NULL THEN
    RAISE EXCEPTION 'grade_appeals.history_guard'
      USING ERRCODE = 'check_violation', DETAIL = 'decision_already_recorded';
  END IF;
  IF NEW.status NOT IN ('CONFIRMED', 'REMANDED', 'CORRECTED')
     OR NEW.reviewer_id IS NULL
     OR NEW.decision_reason IS NULL
     OR NEW.next_review_notice IS NULL
     OR NEW.decided_at IS NULL THEN
    RAISE EXCEPTION 'grade_appeals.history_guard'
      USING ERRCODE = 'check_violation', DETAIL = 'decision_incomplete';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.bp_grade_appeals_history_guard() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS grade_appeals_history_guard ON public.grade_appeals;
CREATE TRIGGER grade_appeals_history_guard
  BEFORE UPDATE OR DELETE ON public.grade_appeals
  FOR EACH ROW EXECUTE FUNCTION public.bp_grade_appeals_history_guard();

DROP TRIGGER IF EXISTS grade_appeals_no_truncate ON public.grade_appeals;
CREATE TRIGGER grade_appeals_no_truncate
  BEFORE TRUNCATE ON public.grade_appeals
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_grade_appeals_history_guard();

CREATE OR REPLACE FUNCTION public.bp_grade_publications_history_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  changeable CONSTANT text[] := ARRAY[
    'superseded_by_publication_id', 'withdrawn_at', 'withdrawn_by',
    'withdrawn_reason', 'withdrawal_notice'
  ];
  supersedes boolean;
  withdraws boolean;
BEGIN
  IF TG_OP <> 'UPDATE' THEN
    RAISE EXCEPTION 'grade_publications.history_guard'
      USING ERRCODE = 'check_violation', DETAIL = lower(TG_OP) || '_refused';
  END IF;
  IF to_jsonb(NEW) = to_jsonb(OLD) THEN
    RETURN NEW;
  END IF;
  IF (to_jsonb(NEW) - changeable) IS DISTINCT FROM (to_jsonb(OLD) - changeable) THEN
    RAISE EXCEPTION 'grade_publications.history_guard'
      USING ERRCODE = 'check_violation', DETAIL = 'publication_immutable';
  END IF;
  supersedes := NEW.superseded_by_publication_id IS DISTINCT FROM OLD.superseded_by_publication_id;
  withdraws := NEW.withdrawn_at IS DISTINCT FROM OLD.withdrawn_at
    OR NEW.withdrawn_by IS DISTINCT FROM OLD.withdrawn_by
    OR NEW.withdrawn_reason IS DISTINCT FROM OLD.withdrawn_reason
    OR NEW.withdrawal_notice IS DISTINCT FROM OLD.withdrawal_notice;
  IF supersedes AND withdraws THEN
    RAISE EXCEPTION 'grade_publications.history_guard'
      USING ERRCODE = 'check_violation', DETAIL = 'one_transition_per_update';
  END IF;
  IF supersedes THEN
    IF OLD.superseded_by_publication_id IS NOT NULL
       OR NEW.superseded_by_publication_id IS NULL
       OR NEW.superseded_by_publication_id = OLD.id
       OR OLD.withdrawn_at IS NOT NULL THEN
      RAISE EXCEPTION 'grade_publications.history_guard'
        USING ERRCODE = 'check_violation', DETAIL = 'supersession_once';
    END IF;
    RETURN NEW;
  END IF;
  IF OLD.withdrawn_at IS NOT NULL
     OR OLD.withdrawn_by IS NOT NULL
     OR OLD.withdrawn_reason IS NOT NULL
     OR OLD.withdrawal_notice IS NOT NULL
     OR OLD.superseded_by_publication_id IS NOT NULL
     OR NEW.withdrawn_at IS NULL
     OR NEW.withdrawn_by IS NULL
     OR NEW.withdrawn_reason IS NULL
     OR NEW.withdrawal_notice IS NULL THEN
    RAISE EXCEPTION 'grade_publications.history_guard'
      USING ERRCODE = 'check_violation', DETAIL = 'withdrawal_once';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.bp_grade_publications_history_guard() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS grade_publications_history_guard ON public.grade_publications;
CREATE TRIGGER grade_publications_history_guard
  BEFORE UPDATE OR DELETE ON public.grade_publications
  FOR EACH ROW EXECUTE FUNCTION public.bp_grade_publications_history_guard();

DROP TRIGGER IF EXISTS grade_publications_no_truncate ON public.grade_publications;
CREATE TRIGGER grade_publications_no_truncate
  BEFORE TRUNCATE ON public.grade_publications
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_grade_publications_history_guard();

COMMIT;
