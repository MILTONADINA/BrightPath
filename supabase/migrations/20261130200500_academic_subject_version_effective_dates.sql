-- BP-ACADEMIC-SUBJECT-001 / BP-GLOBAL-AC-006: subject versions gain a school
-- calendar effective window with the SAME semantics as academic_level_structures
-- (20261110124451_24_locale_policy.sql): effective_from on create; supersede
-- closes the prior version at the new version's effective_from; archive sets the
-- end. A subject version is in force on school date D when
-- effective_from <= D and (effective_to IS NULL OR effective_to > D), and a
-- version that is not active must carry an end date to be in force at all
-- (the backend read enforces this).
--
-- Backfill (existing rows only, no row is deleted). Every date is a recorded
-- fact, never an invented one:
--   - effective_from = the calendar date of created_at in the TENANT's timezone
--     (tenants.timezone), never the database session or UTC calendar date;
--   - a superseded version's effective_to = its successor's effective_from;
--   - an archived version's effective_to = the school-local date (tenant
--     timezone) of its audit_logs row with action 'academic.subject.archived'
--     and resource_type 'academic_subject_version' (the earliest such row), but
--     only when that date is after effective_from. An empty window is never
--     written;
--   - an archived version with no such audit row, or whose archive date is not
--     after effective_from, keeps effective_to NULL. The table has no archive or
--     updated timestamp (created_at is the creation time, not an archive fact),
--     so no date is invented. Such rows are listed by the query in the
--     migration's test and are not in force on any date;
--   - an active version keeps effective_to NULL (open).
--
-- The append-only guard is widened by REPLACING its function in this migration
-- (the earlier migration is not edited). The only new transition is an ACTIVE
-- version closing to superseded or archived while its effective_to is set; every
-- other column, and every DELETE/TRUNCATE, is still refused. The guard is
-- disabled only for the backfill inside this transaction and re-enabled before
-- COMMIT.
--
-- RLS is unchanged: the table is already RLS-enabled with deny-direct policies,
-- and no policy, grant or table is added. Tenant and school predicates stay on
-- every backend query (service_role bypasses RLS).
--
-- Restore path: the added columns and check constraint are the only schema
-- change. Reversal is a new migration that restores the previous guard function
-- body, drops constraint academic_subject_versions_window_check and then drops
-- columns effective_to and effective_from. Rows written with a school date since
-- apply lose those dates on the drop, so export them first if they must be kept.
BEGIN;

ALTER TABLE public.academic_subject_versions
  ADD COLUMN effective_from date,
  ADD COLUMN effective_to date;

ALTER TABLE public.academic_subject_versions
  DISABLE TRIGGER trg_locale_subject_version_guard;

UPDATE public.academic_subject_versions s
SET effective_from = (s.created_at AT TIME ZONE t.timezone)::date
FROM public.tenants t
WHERE t.id = s.tenant_id;

UPDATE public.academic_subject_versions s
SET effective_to = n.effective_from
FROM public.academic_subject_versions n
WHERE n.prior_version_id = s.id
  AND s.status = 'superseded';

UPDATE public.academic_subject_versions s
SET effective_to = (a.archived_at AT TIME ZONE t.timezone)::date
FROM (
  SELECT tenant_id, resource_id, MIN(created_at) AS archived_at
  FROM public.audit_logs
  WHERE action = 'academic.subject.archived'
    AND resource_type = 'academic_subject_version'
    AND resource_id IS NOT NULL
  GROUP BY tenant_id, resource_id
) a
JOIN public.tenants t ON t.id = a.tenant_id
WHERE s.status = 'archived'
  AND s.tenant_id = a.tenant_id
  AND s.id = a.resource_id
  AND (a.archived_at AT TIME ZONE t.timezone)::date > s.effective_from;

ALTER TABLE public.academic_subject_versions
  ALTER COLUMN effective_from SET NOT NULL;

ALTER TABLE public.academic_subject_versions
  ADD CONSTRAINT academic_subject_versions_window_check
  CHECK (effective_to IS NULL OR effective_to >= effective_from);

CREATE OR REPLACE FUNCTION public.bp_locale_subject_version_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' OR TG_OP = 'TRUNCATE' THEN
    RAISE EXCEPTION 'locale.subject_version_immutable' USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.status = 'active' AND NEW.status IN ('superseded', 'archived')
     AND OLD.effective_to IS NULL AND NEW.effective_to IS NOT NULL
     AND (to_jsonb(NEW) - 'status' - 'effective_to') = (to_jsonb(OLD) - 'status' - 'effective_to') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'locale.subject_version_immutable' USING ERRCODE = 'check_violation';
END;
$$;

ALTER TABLE public.academic_subject_versions
  ENABLE TRIGGER trg_locale_subject_version_guard;

COMMIT;
