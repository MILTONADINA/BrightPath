-- BP-ACADEMIC-CALENDAR-001 / BP-ACADEMIC-COHORT-001 / BP-ACADEMIC-ASSIGNMENT-001
-- (FR-001, FR-003, FR-004, FR-005; US-31.1; feature-31-record-boundaries.md).
--
-- Academic structure is versioned. A published version is immutable; the only
-- change allowed to it is supersession (published -> superseded, status only).
-- Overlaps are refused in the database, not only in the client, and the
-- authoritative calendar is exactly one published version per school and year.
--
-- Calendars are drafted and then published by a deliberate, validated action.
-- Cohorts and assignments are created as published versions that supersede their
-- predecessor in the same transaction; the partial unique indexes make a second
-- current version impossible even under a race.
BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS staff_tenant_org_id_key
  ON public.staff (tenant_id, organization_id, id);

-- ---------------------------------------------------------------------------
-- Shared guard: versioned rows
-- ---------------------------------------------------------------------------

-- A draft may be edited or discarded. A published version may only be superseded,
-- and superseding changes nothing but its status. Nothing is ever truncated.
CREATE OR REPLACE FUNCTION public.bp_academic_version_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'TRUNCATE' THEN
    RAISE EXCEPTION 'academic.version_immutable' USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'DELETE' THEN
    IF OLD.status <> 'draft' THEN
      RAISE EXCEPTION 'academic.version_immutable' USING ERRCODE = 'check_violation';
    END IF;
    RETURN OLD;
  END IF;
  IF OLD.status = 'draft' THEN
    RETURN NEW;
  END IF;
  IF OLD.status = 'published' AND NEW.status = 'superseded'
     AND (to_jsonb(NEW) - 'status') = (to_jsonb(OLD) - 'status') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'academic.version_immutable' USING ERRCODE = 'check_violation';
END;
$$;

-- ---------------------------------------------------------------------------
-- Calendar versions and terms (BP-ACADEMIC-CALENDAR-001, FR-003/FR-004)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.academic_calendar_versions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL,
  academic_year_id uuid NOT NULL,
  version_no       integer NOT NULL CHECK (version_no >= 1),
  status           text NOT NULL CHECK (status IN ('draft', 'published', 'superseded')),
  created_by       uuid NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  published_by     uuid,
  published_at     timestamptz,
  CONSTRAINT academic_calendar_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT academic_calendar_year_fk FOREIGN KEY (academic_year_id, tenant_id)
    REFERENCES public.academic_years (id, tenant_id) ON DELETE CASCADE,
  CONSTRAINT academic_calendar_published_complete CHECK (
    status = 'draft' OR (published_by IS NOT NULL AND published_at IS NOT NULL)
  ),
  CONSTRAINT academic_calendar_versions_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT academic_calendar_version_no_key
    UNIQUE (tenant_id, organization_id, academic_year_id, version_no)
);

-- Exactly one authoritative calendar per school and year.
CREATE UNIQUE INDEX IF NOT EXISTS uq_academic_calendar_one_published
  ON public.academic_calendar_versions (tenant_id, organization_id, academic_year_id)
  WHERE status = 'published';

ALTER TABLE public.academic_calendar_versions ENABLE ROW LEVEL SECURITY;

-- A calendar is created as a draft; publication is the deliberate act below.
CREATE OR REPLACE FUNCTION public.academic_calendar_version_insert_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.status <> 'draft' THEN
    RAISE EXCEPTION 'academic.calendar_publish_required' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS academic_calendar_versions_insert_guard ON public.academic_calendar_versions;
CREATE TRIGGER academic_calendar_versions_insert_guard
  BEFORE INSERT ON public.academic_calendar_versions
  FOR EACH ROW EXECUTE FUNCTION public.academic_calendar_version_insert_guard();

DROP TRIGGER IF EXISTS academic_calendar_versions_guard ON public.academic_calendar_versions;
CREATE TRIGGER academic_calendar_versions_guard
  BEFORE UPDATE OR DELETE ON public.academic_calendar_versions
  FOR EACH ROW EXECUTE FUNCTION public.bp_academic_version_guard();

DROP TRIGGER IF EXISTS academic_calendar_versions_no_truncate ON public.academic_calendar_versions;
CREATE TRIGGER academic_calendar_versions_no_truncate
  BEFORE TRUNCATE ON public.academic_calendar_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_academic_version_guard();

CREATE TABLE IF NOT EXISTS public.academic_calendar_terms (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL,
  version_id       uuid NOT NULL,
  term_no          integer NOT NULL CHECK (term_no >= 1),
  label            varchar(120) NOT NULL CHECK (btrim(label) <> ''),
  -- Local calendar dates (date, never timestamptz), so no UTC shift is possible.
  starts_on        date NOT NULL,
  ends_on          date NOT NULL,
  CONSTRAINT academic_calendar_terms_valid_dates CHECK (ends_on >= starts_on),
  CONSTRAINT academic_calendar_terms_version_fk FOREIGN KEY (tenant_id, organization_id, version_id)
    REFERENCES public.academic_calendar_versions (tenant_id, organization_id, id) ON DELETE CASCADE,
  CONSTRAINT academic_calendar_terms_term_key UNIQUE (version_id, term_no)
);

ALTER TABLE public.academic_calendar_terms ENABLE ROW LEVEL SECURITY;

-- Terms may be added, changed or removed only while their version is a draft.
-- Overlapping terms in one version are refused. The parent row lock serialises
-- concurrent term edits with publication.
CREATE OR REPLACE FUNCTION public.academic_calendar_terms_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_version uuid;
  v_status text;
BEGIN
  v_version := COALESCE(NEW.version_id, OLD.version_id);
  SELECT status INTO v_status
    FROM public.academic_calendar_versions WHERE id = v_version FOR UPDATE;
  IF v_status IS DISTINCT FROM 'draft' THEN
    RAISE EXCEPTION 'academic.calendar_published_immutable' USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.version_id <> OLD.version_id THEN
    RAISE EXCEPTION 'academic.calendar_term_move_refused' USING ERRCODE = 'check_violation';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.academic_calendar_terms t
     WHERE t.version_id = NEW.version_id
       AND t.id <> NEW.id
       AND t.starts_on <= NEW.ends_on
       AND t.ends_on >= NEW.starts_on
  ) THEN
    RAISE EXCEPTION 'academic.term_overlap' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS academic_calendar_terms_guard ON public.academic_calendar_terms;
CREATE TRIGGER academic_calendar_terms_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public.academic_calendar_terms
  FOR EACH ROW EXECUTE FUNCTION public.academic_calendar_terms_guard();

-- Publish a draft calendar. Refused without at least one term; the previous
-- published calendar of the same school and year is superseded in the same
-- transaction, and the draft errors are exactly the refusals above.
CREATE OR REPLACE FUNCTION public.academic_calendar_publish(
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
  v_year uuid;
  v_terms integer;
BEGIN
  SELECT status, academic_year_id INTO v_status, v_year
    FROM public.academic_calendar_versions
   WHERE id = p_version_id
     AND tenant_id = p_tenant_id
     AND organization_id = p_organization_id
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'academic.calendar_not_found' USING ERRCODE = 'no_data_found';
  END IF;
  IF v_status <> 'draft' THEN
    RAISE EXCEPTION 'academic.calendar_not_draft' USING ERRCODE = 'check_violation';
  END IF;
  SELECT count(*) INTO v_terms
    FROM public.academic_calendar_terms WHERE version_id = p_version_id;
  IF v_terms < 1 THEN
    RAISE EXCEPTION 'academic.calendar_no_terms' USING ERRCODE = 'check_violation';
  END IF;

  UPDATE public.academic_calendar_versions
     SET status = 'superseded'
   WHERE tenant_id = p_tenant_id
     AND organization_id = p_organization_id
     AND academic_year_id = v_year
     AND status = 'published';

  UPDATE public.academic_calendar_versions
     SET status = 'published',
         published_by = p_actor_id,
         published_at = now()
   WHERE id = p_version_id;
END;
$$;

-- ---------------------------------------------------------------------------
-- Cohort versions (BP-ACADEMIC-COHORT-001, FR-005)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.academic_cohort_versions (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id      uuid NOT NULL,
  cohort_key           uuid NOT NULL,
  version_no           integer NOT NULL CHECK (version_no >= 1),
  -- Exactly one academic period: the published calendar version it belongs to.
  calendar_version_id  uuid NOT NULL,
  name                 varchar(120) NOT NULL CHECK (btrim(name) <> ''),
  level_code           text NOT NULL CHECK (level_code ~ '^[A-Za-z0-9_-]{1,32}$'),
  capacity             integer NOT NULL CHECK (capacity BETWEEN 1 AND 5000),
  status               text NOT NULL CHECK (status IN ('published', 'superseded')),
  published_by         uuid NOT NULL,
  published_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT academic_cohort_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT academic_cohort_period_fk FOREIGN KEY (tenant_id, organization_id, calendar_version_id)
    REFERENCES public.academic_calendar_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT academic_cohort_versions_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT academic_cohort_version_no_key UNIQUE (tenant_id, organization_id, cohort_key, version_no)
);

-- One current version per cohort: a second published version cannot coexist with
-- an unsuperseded one.
CREATE UNIQUE INDEX IF NOT EXISTS uq_academic_cohort_one_published
  ON public.academic_cohort_versions (tenant_id, organization_id, cohort_key)
  WHERE status = 'published';

ALTER TABLE public.academic_cohort_versions ENABLE ROW LEVEL SECURITY;

-- A cohort version is created published and only inside a published period.
CREATE OR REPLACE FUNCTION public.academic_cohort_version_insert_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_period_status text;
BEGIN
  IF NEW.status <> 'published' THEN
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

DROP TRIGGER IF EXISTS academic_cohort_versions_insert_guard ON public.academic_cohort_versions;
CREATE TRIGGER academic_cohort_versions_insert_guard
  BEFORE INSERT ON public.academic_cohort_versions
  FOR EACH ROW EXECUTE FUNCTION public.academic_cohort_version_insert_guard();

DROP TRIGGER IF EXISTS academic_cohort_versions_guard ON public.academic_cohort_versions;
CREATE TRIGGER academic_cohort_versions_guard
  BEFORE UPDATE OR DELETE ON public.academic_cohort_versions
  FOR EACH ROW EXECUTE FUNCTION public.bp_academic_version_guard();

DROP TRIGGER IF EXISTS academic_cohort_versions_no_truncate ON public.academic_cohort_versions;
CREATE TRIGGER academic_cohort_versions_no_truncate
  BEFORE TRUNCATE ON public.academic_cohort_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_academic_version_guard();

-- ---------------------------------------------------------------------------
-- Staff assignment versions (BP-ACADEMIC-ASSIGNMENT-001, FR-001)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.academic_assignment_versions (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id      uuid NOT NULL,
  assignment_key       uuid NOT NULL,
  version_no           integer NOT NULL CHECK (version_no >= 1),
  staff_id             uuid NOT NULL,
  cohort_version_id    uuid NOT NULL,
  subject_code         text NOT NULL CHECK (btrim(subject_code) <> '' AND char_length(subject_code) <= 32),
  effective_from       date NOT NULL,
  effective_to         date,
  status               text NOT NULL CHECK (status IN ('published', 'superseded')),
  published_by         uuid NOT NULL,
  published_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT academic_assignment_effective_range CHECK (effective_to IS NULL OR effective_to >= effective_from),
  CONSTRAINT academic_assignment_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT academic_assignment_staff_fk FOREIGN KEY (tenant_id, organization_id, staff_id)
    REFERENCES public.staff (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT academic_assignment_cohort_fk FOREIGN KEY (tenant_id, organization_id, cohort_version_id)
    REFERENCES public.academic_cohort_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT academic_assignment_versions_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT academic_assignment_version_no_key UNIQUE (tenant_id, organization_id, assignment_key, version_no)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_academic_assignment_one_published
  ON public.academic_assignment_versions (tenant_id, organization_id, assignment_key)
  WHERE status = 'published';

ALTER TABLE public.academic_assignment_versions ENABLE ROW LEVEL SECURITY;

-- An assignment is created published. It may not overlap another published
-- assignment of the same staff member, subject and cohort (open-ended = forever).
-- The advisory lock serialises concurrent inserts for the same staff and subject.
CREATE OR REPLACE FUNCTION public.academic_assignment_version_insert_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_cohort_key uuid;
BEGIN
  IF NEW.status <> 'published' THEN
    RAISE EXCEPTION 'academic.assignment_status_invalid' USING ERRCODE = 'check_violation';
  END IF;
  SELECT cohort_key INTO v_cohort_key
    FROM public.academic_cohort_versions
   WHERE id = NEW.cohort_version_id
     AND tenant_id = NEW.tenant_id
     AND organization_id = NEW.organization_id;
  PERFORM pg_advisory_xact_lock(hashtext(
    NEW.tenant_id::text || ':' || NEW.staff_id::text || ':' || NEW.subject_code
  ));
  IF EXISTS (
    SELECT 1
      FROM public.academic_assignment_versions a
      JOIN public.academic_cohort_versions c
        ON c.id = a.cohort_version_id
       AND c.tenant_id = a.tenant_id
       AND c.organization_id = a.organization_id
     WHERE a.tenant_id = NEW.tenant_id
       AND a.organization_id = NEW.organization_id
       AND a.staff_id = NEW.staff_id
       AND a.subject_code = NEW.subject_code
       AND a.status = 'published'
       AND a.assignment_key <> NEW.assignment_key
       AND c.cohort_key = v_cohort_key
       AND a.effective_from <= COALESCE(NEW.effective_to, 'infinity'::date)
       AND COALESCE(a.effective_to, 'infinity'::date) >= NEW.effective_from
  ) THEN
    RAISE EXCEPTION 'academic.assignment_overlap' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS academic_assignment_versions_insert_guard ON public.academic_assignment_versions;
CREATE TRIGGER academic_assignment_versions_insert_guard
  BEFORE INSERT ON public.academic_assignment_versions
  FOR EACH ROW EXECUTE FUNCTION public.academic_assignment_version_insert_guard();

DROP TRIGGER IF EXISTS academic_assignment_versions_guard ON public.academic_assignment_versions;
CREATE TRIGGER academic_assignment_versions_guard
  BEFORE UPDATE OR DELETE ON public.academic_assignment_versions
  FOR EACH ROW EXECUTE FUNCTION public.bp_academic_version_guard();

DROP TRIGGER IF EXISTS academic_assignment_versions_no_truncate ON public.academic_assignment_versions;
CREATE TRIGGER academic_assignment_versions_no_truncate
  BEFORE TRUNCATE ON public.academic_assignment_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_academic_version_guard();

-- ---------------------------------------------------------------------------
-- Direct client access is denied; NestJS (service_role) is the only writer.
-- ---------------------------------------------------------------------------

DROP POLICY IF EXISTS academic_calendar_versions_deny_direct ON public.academic_calendar_versions;
CREATE POLICY academic_calendar_versions_deny_direct ON public.academic_calendar_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS academic_calendar_terms_deny_direct ON public.academic_calendar_terms;
CREATE POLICY academic_calendar_terms_deny_direct ON public.academic_calendar_terms
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS academic_cohort_versions_deny_direct ON public.academic_cohort_versions;
CREATE POLICY academic_cohort_versions_deny_direct ON public.academic_cohort_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS academic_assignment_versions_deny_direct ON public.academic_assignment_versions;
CREATE POLICY academic_assignment_versions_deny_direct ON public.academic_assignment_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
