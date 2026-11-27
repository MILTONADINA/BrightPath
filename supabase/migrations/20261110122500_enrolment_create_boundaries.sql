-- BP-ENROLMENT-CREATE-001 (FR-021, FR-022, FR-023; US-31.4; feature-31-record-boundaries.md).
--
-- An enrolment creates exactly one learner-school-period-cohort membership from a
-- prerequisite record that the school has authorized. Three rules are enforced here,
-- not only in the NestJS layer:
--   1. The school's enrolment-prerequisite policy is a versioned record with NO
--      default. While no published version exists, no membership can be created.
--      The policy VALUES (which prerequisite kinds count) are the school's own
--      (LB-07-ACADEMIC); the F-01 onboarding rule is deliberately not modelled here.
--   2. A prerequisite record is consumed exactly once, by exactly one membership.
--   3. A learner holds at most one active membership per cohort version, and a
--      membership is append-only. Enrolment emits no guardian, payer, invoice,
--      placement or consent rows: this migration creates none and nothing triggers one.
BEGIN;

-- ---------------------------------------------------------------------------
-- Shared guard: append-only rows
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.bp_enrolment_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'enrolment.append_only' USING ERRCODE = 'check_violation';
END;
$$;

-- ---------------------------------------------------------------------------
-- Enrolment prerequisite policy versions (BP-ENROLMENT-CREATE-001, LB-07-ACADEMIC)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.enrolment_prerequisite_policy_versions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL,
  version_no       integer NOT NULL CHECK (version_no >= 1),
  status           text NOT NULL CHECK (status IN ('draft', 'published', 'superseded')),
  -- No default: configuration is written by the school. JSON shape:
  -- { "prerequisite_kinds": ["<KIND>", ...] }
  configuration    jsonb CHECK (configuration IS NULL OR jsonb_typeof(configuration) = 'object'),
  published_by     uuid,
  published_at     timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT enrolment_prereq_policy_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT enrolment_prereq_policy_published_complete CHECK (
    status = 'draft'
    OR (configuration IS NOT NULL AND published_by IS NOT NULL AND published_at IS NOT NULL)
  ),
  CONSTRAINT enrolment_prereq_policy_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT enrolment_prereq_policy_version_no_key UNIQUE (tenant_id, organization_id, version_no)
);

-- Exactly one authoritative published policy per school.
CREATE UNIQUE INDEX IF NOT EXISTS uq_enrolment_prereq_policy_one_published
  ON public.enrolment_prerequisite_policy_versions (tenant_id, organization_id)
  WHERE status = 'published';

ALTER TABLE public.enrolment_prerequisite_policy_versions ENABLE ROW LEVEL SECURITY;

-- A policy version is created as a draft; publication is the deliberate act below.
CREATE OR REPLACE FUNCTION public.enrolment_prereq_policy_insert_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.status <> 'draft' THEN
    RAISE EXCEPTION 'enrolment.policy_publish_required' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enrolment_prereq_policy_insert_guard ON public.enrolment_prerequisite_policy_versions;
CREATE TRIGGER enrolment_prereq_policy_insert_guard
  BEFORE INSERT ON public.enrolment_prerequisite_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.enrolment_prereq_policy_insert_guard();

-- A draft may be edited or discarded. A published version may only be superseded,
-- and superseding changes nothing but its status.
CREATE OR REPLACE FUNCTION public.enrolment_prereq_policy_version_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status <> 'draft' THEN
      RAISE EXCEPTION 'enrolment.policy_immutable' USING ERRCODE = 'check_violation';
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
  RAISE EXCEPTION 'enrolment.policy_immutable' USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS enrolment_prereq_policy_versions_guard ON public.enrolment_prerequisite_policy_versions;
CREATE TRIGGER enrolment_prereq_policy_versions_guard
  BEFORE UPDATE OR DELETE ON public.enrolment_prerequisite_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.enrolment_prereq_policy_version_guard();

DROP TRIGGER IF EXISTS enrolment_prereq_policy_versions_no_truncate ON public.enrolment_prerequisite_policy_versions;
CREATE TRIGGER enrolment_prereq_policy_versions_no_truncate
  BEFORE TRUNCATE ON public.enrolment_prerequisite_policy_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_enrolment_append_only_guard();

-- Publish a draft policy. Refuses without a school-supplied, non-empty list of
-- prerequisite kinds. The previous published version is superseded in the same
-- transaction, so memberships already created keep their original basis.
CREATE OR REPLACE FUNCTION public.enrolment_prerequisite_policy_publish(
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
  v_config jsonb;
BEGIN
  SELECT status, configuration INTO v_status, v_config
    FROM public.enrolment_prerequisite_policy_versions
   WHERE id = p_version_id
     AND tenant_id = p_tenant_id
     AND organization_id = p_organization_id
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'enrolment.policy_not_found' USING ERRCODE = 'no_data_found';
  END IF;
  IF v_status <> 'draft' THEN
    RAISE EXCEPTION 'enrolment.policy_not_draft' USING ERRCODE = 'check_violation';
  END IF;
  IF v_config IS NULL
     OR jsonb_typeof(v_config -> 'prerequisite_kinds') IS DISTINCT FROM 'array'
     OR jsonb_array_length(v_config -> 'prerequisite_kinds') < 1 THEN
    RAISE EXCEPTION 'enrolment.policy_not_configured' USING ERRCODE = 'check_violation';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(v_config -> 'prerequisite_kinds') AS k(value)
     WHERE jsonb_typeof(k.value) <> 'string'
        OR (k.value #>> '{}') !~ '^[A-Z][A-Z0-9_]{0,63}$'
  ) THEN
    RAISE EXCEPTION 'enrolment.policy_kind_invalid' USING ERRCODE = 'check_violation';
  END IF;

  UPDATE public.enrolment_prerequisite_policy_versions
     SET status = 'superseded'
   WHERE tenant_id = p_tenant_id
     AND organization_id = p_organization_id
     AND status = 'published';

  UPDATE public.enrolment_prerequisite_policy_versions
     SET status = 'published',
         published_by = p_actor_id,
         published_at = now()
   WHERE id = p_version_id;
END;
$$;

-- ---------------------------------------------------------------------------
-- Prerequisite records (BP-ENROLMENT-CREATE-001, FR-021)
-- An authorized prerequisite for one learner at one school. Consumed exactly once.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.enrolment_prerequisite_records (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                 uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id           uuid NOT NULL,
  learner_id                uuid NOT NULL,
  prerequisite_kind         text NOT NULL CHECK (prerequisite_kind ~ '^[A-Z][A-Z0-9_]{0,63}$'),
  authorized_by             uuid NOT NULL,
  authorized_at             timestamptz NOT NULL DEFAULT now(),
  consumed_at               timestamptz,
  consumed_by_membership_id uuid,
  CONSTRAINT enrolment_prereq_record_consumed_complete CHECK (
    (consumed_at IS NULL AND consumed_by_membership_id IS NULL)
    OR (consumed_at IS NOT NULL AND consumed_by_membership_id IS NOT NULL)
  ),
  CONSTRAINT enrolment_prereq_record_learner_fk FOREIGN KEY (tenant_id, organization_id, learner_id)
    REFERENCES public.students (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT enrolment_prereq_record_scope_key UNIQUE (tenant_id, organization_id, id)
);

ALTER TABLE public.enrolment_prerequisite_records ENABLE ROW LEVEL SECURITY;

-- A record is consumed at most once, and only by setting the consumption stamp.
-- Its authorization fields never change and it is never deleted.
CREATE OR REPLACE FUNCTION public.enrolment_prerequisite_record_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'enrolment.prerequisite_append_only' USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.consumed_at IS NOT NULL THEN
    RAISE EXCEPTION 'enrolment.prerequisite_consumed' USING ERRCODE = 'check_violation';
  END IF;
  IF (to_jsonb(NEW) - 'consumed_at' - 'consumed_by_membership_id')
     <> (to_jsonb(OLD) - 'consumed_at' - 'consumed_by_membership_id') THEN
    RAISE EXCEPTION 'enrolment.prerequisite_append_only' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enrolment_prerequisite_records_guard ON public.enrolment_prerequisite_records;
CREATE TRIGGER enrolment_prerequisite_records_guard
  BEFORE UPDATE OR DELETE ON public.enrolment_prerequisite_records
  FOR EACH ROW EXECUTE FUNCTION public.enrolment_prerequisite_record_guard();

DROP TRIGGER IF EXISTS enrolment_prerequisite_records_no_truncate ON public.enrolment_prerequisite_records;
CREATE TRIGGER enrolment_prerequisite_records_no_truncate
  BEFORE TRUNCATE ON public.enrolment_prerequisite_records
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_enrolment_append_only_guard();

-- ---------------------------------------------------------------------------
-- Enrolment memberships (BP-ENROLMENT-CREATE-001, FR-021, FR-022, FR-023)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.enrolment_memberships (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                 uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id           uuid NOT NULL,
  learner_id                uuid NOT NULL,
  cohort_version_id         uuid NOT NULL,
  -- The academic period the cohort version belongs to (denormalised, checked on insert).
  calendar_version_id       uuid NOT NULL,
  effective_from            date NOT NULL,
  status                    text NOT NULL DEFAULT 'active' CHECK (status IN ('active')),
  prerequisite_record_id    uuid NOT NULL,
  -- Idempotency: one effect per intent. The digest pins the request content.
  intent_id                 uuid NOT NULL,
  request_digest            text NOT NULL CHECK (char_length(request_digest) = 64),
  created_by                uuid NOT NULL,
  created_at                timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT enrolment_memberships_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT enrolment_memberships_learner_fk FOREIGN KEY (tenant_id, organization_id, learner_id)
    REFERENCES public.students (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT enrolment_memberships_cohort_fk FOREIGN KEY (tenant_id, organization_id, cohort_version_id)
    REFERENCES public.academic_cohort_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT enrolment_memberships_prerequisite_fk FOREIGN KEY (tenant_id, organization_id, prerequisite_record_id)
    REFERENCES public.enrolment_prerequisite_records (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT enrolment_memberships_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT enrolment_memberships_intent_key UNIQUE (tenant_id, intent_id),
  -- One prerequisite record backs at most one membership.
  CONSTRAINT enrolment_memberships_prerequisite_key UNIQUE (prerequisite_record_id)
);

-- At most one active membership per learner and cohort version.
CREATE UNIQUE INDEX IF NOT EXISTS uq_enrolment_membership_one_active
  ON public.enrolment_memberships (tenant_id, organization_id, learner_id, cohort_version_id)
  WHERE status = 'active';

ALTER TABLE public.enrolment_memberships ENABLE ROW LEVEL SECURITY;

-- The membership may only be created for a published cohort version of the same
-- school, against the period that cohort belongs to, and while its prerequisite
-- record is unconsumed and of the same learner. The prerequisite is consumed by the
-- same transaction, so a membership can never exist without its consumption.
CREATE OR REPLACE FUNCTION public.enrolment_membership_insert_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_cohort_status text;
  v_cohort_period uuid;
  v_prereq_learner uuid;
  v_prereq_consumed timestamptz;
BEGIN
  SELECT status, calendar_version_id INTO v_cohort_status, v_cohort_period
    FROM public.academic_cohort_versions
   WHERE id = NEW.cohort_version_id
     AND tenant_id = NEW.tenant_id
     AND organization_id = NEW.organization_id;
  IF v_cohort_status IS DISTINCT FROM 'published' THEN
    RAISE EXCEPTION 'enrolment.cohort_not_published' USING ERRCODE = 'check_violation';
  END IF;
  IF v_cohort_period IS DISTINCT FROM NEW.calendar_version_id THEN
    RAISE EXCEPTION 'enrolment.period_mismatch' USING ERRCODE = 'check_violation';
  END IF;

  SELECT learner_id, consumed_at INTO v_prereq_learner, v_prereq_consumed
    FROM public.enrolment_prerequisite_records
   WHERE id = NEW.prerequisite_record_id
     AND tenant_id = NEW.tenant_id
     AND organization_id = NEW.organization_id
   FOR UPDATE;
  IF v_prereq_learner IS DISTINCT FROM NEW.learner_id THEN
    RAISE EXCEPTION 'enrolment.prerequisite_learner_mismatch' USING ERRCODE = 'check_violation';
  END IF;
  IF v_prereq_consumed IS NOT NULL THEN
    RAISE EXCEPTION 'enrolment.prerequisite_consumed' USING ERRCODE = 'unique_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enrolment_memberships_insert_guard ON public.enrolment_memberships;
CREATE TRIGGER enrolment_memberships_insert_guard
  BEFORE INSERT ON public.enrolment_memberships
  FOR EACH ROW EXECUTE FUNCTION public.enrolment_membership_insert_guard();

-- Append-only: a membership is never updated, deleted or truncated.
DROP TRIGGER IF EXISTS enrolment_memberships_append_only ON public.enrolment_memberships;
CREATE TRIGGER enrolment_memberships_append_only
  BEFORE UPDATE OR DELETE ON public.enrolment_memberships
  FOR EACH ROW EXECUTE FUNCTION public.bp_enrolment_append_only_guard();

DROP TRIGGER IF EXISTS enrolment_memberships_no_truncate ON public.enrolment_memberships;
CREATE TRIGGER enrolment_memberships_no_truncate
  BEFORE TRUNCATE ON public.enrolment_memberships
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_enrolment_append_only_guard();

-- ---------------------------------------------------------------------------
-- Direct client access is denied; NestJS (service_role) is the only writer.
-- ---------------------------------------------------------------------------

DROP POLICY IF EXISTS enrolment_prerequisite_policy_versions_deny_direct ON public.enrolment_prerequisite_policy_versions;
CREATE POLICY enrolment_prerequisite_policy_versions_deny_direct ON public.enrolment_prerequisite_policy_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS enrolment_prerequisite_records_deny_direct ON public.enrolment_prerequisite_records;
CREATE POLICY enrolment_prerequisite_records_deny_direct ON public.enrolment_prerequisite_records
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS enrolment_memberships_deny_direct ON public.enrolment_memberships;
CREATE POLICY enrolment_memberships_deny_direct ON public.enrolment_memberships
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
