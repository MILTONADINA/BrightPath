-- FR-008 (features/feature-03-activities.md, Data Model Requirements): the
-- legacy activity_participation and activity_sessions tables carry tenant_id
-- but no ADR-006 leaf organization_id. This is the ADDITIVE phase of an
-- additive-then-contract sequence:
--   1. add a nullable organization_id to both tables;
--   2. backfill it from the parent extra_curricular_activities row, matching
--      tenant_id as well as activity_id; a participation whose learner sits in
--      a different leaf than its activity is ambiguous and stays NULL;
--   3. add composite same-scope foreign keys and scope indexes;
--   4. keep RLS enabled (static per-table statements);
--   5. refuse new writes of activity_assessments.photos (history is retained).
-- NULL organization_id is never a wildcard: the backend treats such a row as
-- not found. The CONTRACT phase (SET NOT NULL after the NULL rows are repaired,
-- then dropping photos) is a later, separate migration.
-- Reverse of this phase: drop the trigger, function, constraints, indexes and
-- the two organization_id columns; no other data is changed.

-- Composite scope targets (already created by earlier migrations; idempotent).
CREATE UNIQUE INDEX IF NOT EXISTS idx_extra_curricular_activities_tenant_org_id
  ON public.extra_curricular_activities (tenant_id, organization_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_students_tenant_org_identity
  ON public.students (tenant_id, organization_id, id);

-- 1. Additive, nullable columns.
ALTER TABLE public.activity_participation
  ADD COLUMN IF NOT EXISTS organization_id uuid;
ALTER TABLE public.activity_sessions
  ADD COLUMN IF NOT EXISTS organization_id uuid;

-- 2. Backfill. Only an unambiguous match is written; anything else stays NULL.
UPDATE public.activity_participation AS p
SET organization_id = a.organization_id
FROM public.extra_curricular_activities AS a
WHERE p.organization_id IS NULL
  AND a.id = p.activity_id
  AND a.tenant_id = p.tenant_id
  AND a.organization_id IS NOT NULL
  AND EXISTS (
    SELECT 1
    FROM public.students AS s
    WHERE s.id = p.student_id
      AND s.tenant_id = p.tenant_id
      AND s.organization_id = a.organization_id
  );

UPDATE public.activity_sessions AS ses
SET organization_id = a.organization_id
FROM public.extra_curricular_activities AS a
WHERE ses.organization_id IS NULL
  AND a.id = ses.activity_id
  AND a.tenant_id = ses.tenant_id
  AND a.organization_id IS NOT NULL;

-- 3. Same-scope composite foreign keys (MATCH SIMPLE: a NULL organization_id
-- row is not checked, which is why the backend refuses it). Added NOT VALID and
-- then validated so the backfilled rows are proven without a long lock.
ALTER TABLE public.activity_participation
  ADD CONSTRAINT activity_participation_activity_scope_fk
  FOREIGN KEY (tenant_id, organization_id, activity_id)
  REFERENCES public.extra_curricular_activities (tenant_id, organization_id, id)
  ON DELETE CASCADE NOT VALID;
ALTER TABLE public.activity_participation
  VALIDATE CONSTRAINT activity_participation_activity_scope_fk;

ALTER TABLE public.activity_participation
  ADD CONSTRAINT activity_participation_student_scope_fk
  FOREIGN KEY (tenant_id, organization_id, student_id)
  REFERENCES public.students (tenant_id, organization_id, id)
  ON DELETE CASCADE NOT VALID;
ALTER TABLE public.activity_participation
  VALIDATE CONSTRAINT activity_participation_student_scope_fk;

ALTER TABLE public.activity_sessions
  ADD CONSTRAINT activity_sessions_activity_scope_fk
  FOREIGN KEY (tenant_id, organization_id, activity_id)
  REFERENCES public.extra_curricular_activities (tenant_id, organization_id, id)
  ON DELETE CASCADE NOT VALID;
ALTER TABLE public.activity_sessions
  VALIDATE CONSTRAINT activity_sessions_activity_scope_fk;

CREATE INDEX IF NOT EXISTS idx_activity_participation_scope
  ON public.activity_participation (tenant_id, organization_id, activity_id);
CREATE INDEX IF NOT EXISTS idx_activity_sessions_scope
  ON public.activity_sessions (tenant_id, organization_id, activity_id);

-- 4. RLS stays enabled on both legacy tables. Existing tenant policies are
-- unchanged; service_role bypasses RLS, so the backend predicates
-- tenant_id AND organization_id on every query (FR-008).
ALTER TABLE public.activity_participation ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_sessions ENABLE ROW LEVEL SECURITY;

-- 5. Stop writing activity_assessments.photos (minor's image, special PII
-- class). Existing values are retained for the contract migration; a new or
-- changed non-NULL value is refused. Clearing the value is allowed.
CREATE OR REPLACE FUNCTION public.activity_assessments_photos_frozen()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.photos IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.photos IS DISTINCT FROM OLD.photos) THEN
    RAISE EXCEPTION 'activity_assessments.photos is no longer written'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS activity_assessments_photos_frozen
  ON public.activity_assessments;
CREATE TRIGGER activity_assessments_photos_frozen
  BEFORE INSERT OR UPDATE OF photos ON public.activity_assessments
  FOR EACH ROW EXECUTE FUNCTION public.activity_assessments_photos_frozen();

COMMENT ON COLUMN public.activity_participation.organization_id IS
  'ADR-006 leaf (FR-008). NULL = unbackfilled or ambiguous; backend treats as not found.';
COMMENT ON COLUMN public.activity_sessions.organization_id IS
  'ADR-006 leaf (FR-008). NULL = unbackfilled or ambiguous; backend treats as not found.';
