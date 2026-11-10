-- BP-ACADEMIC-COHORT-001 (FR-005): a cohort version is created as a draft, and
-- becomes the current version only through a deliberate publish action.
--
-- create          -> draft version 1 inside one published academic period
-- publish         -> the draft becomes published; the prior published version of
--                    the same cohort is superseded in the same transaction
-- supersede       -> a new draft (next version number); the current published
--                    version is untouched until that draft is published
--
-- At most one draft per cohort exists at a time. Published and superseded
-- versions keep the immutability rules of bp_academic_version_guard.
BEGIN;

-- Replace the status check (created in 20261110121000) so drafts are allowed.
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT conname
      FROM pg_constraint
     WHERE conrelid = 'public.academic_cohort_versions'::regclass
       AND contype = 'c'
       AND pg_get_constraintdef(oid) LIKE '%status%'
  LOOP
    EXECUTE format(
      'ALTER TABLE public.academic_cohort_versions DROP CONSTRAINT %I',
      r.conname
    );
  END LOOP;
END;
$$;

ALTER TABLE public.academic_cohort_versions
  ADD CONSTRAINT academic_cohort_versions_status_check
  CHECK (status IN ('draft', 'published', 'superseded'));

-- Publication facts are absent on a draft and present on every published or
-- superseded version.
ALTER TABLE public.academic_cohort_versions ALTER COLUMN published_by DROP NOT NULL;
ALTER TABLE public.academic_cohort_versions ALTER COLUMN published_at DROP DEFAULT;
ALTER TABLE public.academic_cohort_versions ALTER COLUMN published_at DROP NOT NULL;

ALTER TABLE public.academic_cohort_versions
  ADD CONSTRAINT academic_cohort_publish_complete CHECK (
    (status = 'draft' AND published_by IS NULL AND published_at IS NULL)
    OR (status IN ('published', 'superseded')
        AND published_by IS NOT NULL AND published_at IS NOT NULL)
  );

-- One pending draft per cohort: a second supersession while one is open is refused.
CREATE UNIQUE INDEX IF NOT EXISTS uq_academic_cohort_one_draft
  ON public.academic_cohort_versions (tenant_id, organization_id, cohort_key)
  WHERE status = 'draft';

-- A cohort version is created as a draft and only inside a published period.
CREATE OR REPLACE FUNCTION public.academic_cohort_version_insert_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_period_status text;
BEGIN
  IF NEW.status <> 'draft' THEN
    RAISE EXCEPTION 'academic.cohort_status_invalid' USING ERRCODE = 'check_violation';
  END IF;
  SELECT status INTO v_period_status
    FROM public.academic_calendar_versions
   WHERE id = NEW.calendar_version_id
     AND tenant_id = NEW.tenant_id
     AND organization_id = NEW.organization_id
   FOR SHARE;
  IF v_period_status IS DISTINCT FROM 'published' THEN
    RAISE EXCEPTION 'academic.cohort_period_not_published' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

-- Publish a draft cohort version. Re-publishing an already published version is
-- a no-op (state-based idempotency). The prior published version of the same
-- cohort is superseded in the same transaction. The period must still be
-- published when the cohort is published.
CREATE OR REPLACE FUNCTION public.academic_cohort_publish(
  p_tenant_id uuid,
  p_organization_id uuid,
  p_version_id uuid,
  p_actor_id uuid
)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  v_status text;
  v_key uuid;
  v_period uuid;
  v_period_status text;
BEGIN
  SELECT status, cohort_key, calendar_version_id INTO v_status, v_key, v_period
    FROM public.academic_cohort_versions
   WHERE id = p_version_id
     AND tenant_id = p_tenant_id
     AND organization_id = p_organization_id
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'academic.cohort_not_found' USING ERRCODE = 'no_data_found';
  END IF;
  IF v_status = 'published' THEN
    RETURN;
  END IF;
  IF v_status <> 'draft' THEN
    RAISE EXCEPTION 'academic.cohort_not_draft' USING ERRCODE = 'check_violation';
  END IF;

  SELECT status INTO v_period_status
    FROM public.academic_calendar_versions
   WHERE id = v_period
     AND tenant_id = p_tenant_id
     AND organization_id = p_organization_id
   FOR SHARE;
  IF v_period_status IS DISTINCT FROM 'published' THEN
    RAISE EXCEPTION 'academic.cohort_period_not_published' USING ERRCODE = 'check_violation';
  END IF;

  UPDATE public.academic_cohort_versions
     SET status = 'superseded'
   WHERE tenant_id = p_tenant_id
     AND organization_id = p_organization_id
     AND cohort_key = v_key
     AND status = 'published';

  UPDATE public.academic_cohort_versions
     SET status = 'published',
         published_by = p_actor_id,
         published_at = now()
   WHERE id = p_version_id;
END;
$$;

COMMIT;
