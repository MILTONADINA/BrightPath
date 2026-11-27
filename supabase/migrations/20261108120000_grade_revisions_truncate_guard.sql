-- BP-GRADE-CORRECT-001 / BP-GRADE-WITHDRAW-001: grade_revisions is the append-only
-- ledger behind every grade correction and withdrawal. 20261107120000 guards UPDATE
-- and DELETE per row, but row triggers never fire on TRUNCATE, and service_role keeps
-- Supabase's default ALL. Without this migration service_role can TRUNCATE the ledger,
-- or TRUNCATE public.grades CASCADE (which cascades into grade_revisions), and then
-- hard-delete and re-insert an approved-withdrawn grade with no revision left.
-- Immune to TRUNCATE means two layers, each failing closed on its own: no role that
-- serves clients or the backend holds TRUNCATE, and a statement-level BEFORE TRUNCATE
-- trigger refuses every other role, the table owner included. The trigger also fires
-- for the cascade of TRUNCATE public.grades CASCADE.
-- Additive only: this file does not edit 20261107120000.
BEGIN;

REVOKE TRUNCATE ON public.grade_revisions FROM service_role, authenticated, anon;

CREATE OR REPLACE FUNCTION public.bpa_grade_revisions_reject_truncate()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION '% is a retained record (TRUNCATE)', TG_TABLE_NAME
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

REVOKE ALL ON FUNCTION public.bpa_grade_revisions_reject_truncate() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS grade_revisions_no_truncate ON public.grade_revisions;
CREATE TRIGGER grade_revisions_no_truncate
  BEFORE TRUNCATE ON public.grade_revisions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bpa_grade_revisions_reject_truncate();

COMMIT;
