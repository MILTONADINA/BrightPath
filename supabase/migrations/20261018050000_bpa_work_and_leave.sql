-- ============================================================================
-- Migration: Staff work, time and leave (feature 43, BPA-WORK-AND-LEAVE)
-- Date: 2026-10-09
--
-- Expands the schema and backfills legacy data. No legacy table or column is
-- dropped, but the file does change the two legacy leave tables in place:
-- staff_leave_requests gains columns, a defaults trigger, a unique index and two
-- NOT VALID constraints (status CHECK, leaf-scope FK), and BOTH legacy leave
-- tables (staff_leave_requests, staff_leave_balances) have every existing RLS
-- policy dropped and replaced by a deny-all policy for client roles. It also
-- registers the staff.hr.enabled feature flag, OFF.
--
--   * employment_term_versions / employment_notice_acknowledgements
--       effective-dated terms, compare-and-swap by (staff, version), no overlap
--       (EXCLUDE), history append-only; a prior row may only be closed/superseded
--   * work_schedule_versions            planned work only; no link to evidence
--   * capture_capabilities              per leaf and channel, default OFF;
--                                       LOCATION/BIOMETRIC need both approval ids
--   * time_observations                 closed source enum, uncertainty, state,
--                                       correction link; append-only
--   * timesheets / timesheet_versions   human-approved, approver <> subject
--   * leave_policy_versions             employer-supplied, no code defaults
--   * leave_request_versions / leave_decisions / leave_balance_ledger /
--     leave_evidence / manual_emergency_leave_records
--       one decision per version, ledger SUM is the balance (never negative),
--       confidential evidence in a restricted table with no URL column
--   * performance_criteria_versions / performance_assessments (+_versions) /
--     performance_responses             no foreign key to pay or discipline
--   * payroll_time_inputs               only APPROVED, current sources
--   * staff_leave_requests (existing)   gains leaf organization_id, version,
--     requested_days, decided_days, reason_category, designated_decider_user_id,
--     intent_id and request_digest
--
-- Supporting objects: the btree_gist extension, composite (tenant_id, id) unique
-- indexes on organizations, staff and staff_leave_requests, and the wl_* guard
-- and default functions and triggers.
--
-- Scope: every new table carries tenant_id and the leaf organization_id with
-- composite same-scope foreign keys; every reference between these tables (and to
-- staff_leave_requests) is a composite (tenant_id, id) foreign key, so a child
-- row can never point at another tenant's parent. RLS is enabled on every new table with a
-- deny policy for client roles: all access is through NestJS (service_role), and
-- no authenticated browser/native session may read HR data directly. That
-- includes the two LEGACY tables this feature builds on: their tenant-wide
-- permissive policies are dropped and replaced by the same deny policy.
--
-- Backfill (idempotent): every legacy request with a valid date range gets a
-- version-1 snapshot, and each legacy staff_leave_balances row that is the
-- latest year per staff and type, with remaining_days > 0, becomes a LEGACY
-- ledger opening, shown as "not confirmed by policy", never as entitlement.
--
-- The later column/table contract step ships separately with its own mutation
-- proof. Rollback is manual: see the end of file. It drops every object this
-- file adds (tables, trigger, indexes including the three composite unique
-- indexes, columns, constraints, functions, the feature flag and the btree_gist
-- extension, which this file introduces). It does not restore the legacy
-- policies this file dropped, and it does not remove the backfilled rows other
-- than by dropping the tables that hold them.
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;

-- ---------------------------------------------------------------------------
-- Composite-key targets so child tables can pin tenant AND leaf in one FK.
-- ---------------------------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS organizations_tenant_id_id_uq
  ON public.organizations (tenant_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS staff_tenant_org_id_uq
  ON public.staff (tenant_id, organization_id, id);
-- Work-and-leave history references the employee by (tenant, id) only: each
-- history row keeps the leaf it was recorded under in its own organization_id
-- column, while staff.organization_id stays free to change on a transfer.
CREATE UNIQUE INDEX IF NOT EXISTS staff_tenant_id_id_uq
  ON public.staff (tenant_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS staff_leave_requests_tenant_id_id_uq
  ON public.staff_leave_requests (tenant_id, id);

-- ---------------------------------------------------------------------------
-- Guard functions (SECURITY INVOKER, empty search_path, fully qualified).
-- ---------------------------------------------------------------------------

-- Append-only: UPDATE is never allowed; DELETE is allowed only as the cascade of
-- a deliberate whole-tenant purge (trigger depth > 1), never directly.
CREATE OR REPLACE FUNCTION public.wl_forbid_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' AND pg_catalog.pg_trigger_depth() > 1 THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'append-only: % rows are immutable (record a linked correction)', TG_TABLE_NAME
    USING ERRCODE = 'integrity_constraint_violation';
END;
$$;

-- Effective-dated versions: the only permitted change to a stored row is to
-- close its end date once (NULL -> date) or mark it superseded once.
CREATE OR REPLACE FUNCTION public.wl_closable_version_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  o jsonb;
  n jsonb;
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF pg_catalog.pg_trigger_depth() > 1 THEN
      RETURN OLD;
    END IF;
    RAISE EXCEPTION 'append-only: % rows cannot be deleted', TG_TABLE_NAME
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;
  o := pg_catalog.to_jsonb(OLD);
  n := pg_catalog.to_jsonb(NEW);
  IF (o - 'effective_to' - 'superseded_by_id') IS DISTINCT FROM (n - 'effective_to' - 'superseded_by_id')
     OR (o ->> 'effective_to' IS NOT NULL AND n ->> 'effective_to' IS DISTINCT FROM o ->> 'effective_to')
     OR (o ->> 'superseded_by_id' IS NOT NULL AND n ->> 'superseded_by_id' IS DISTINCT FROM o ->> 'superseded_by_id') THEN
    RAISE EXCEPTION 'append-only: % history is immutable; close the end date or record a linked version', TG_TABLE_NAME
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;
  RETURN NEW;
END;
$$;

-- Schedules: a draft is immutable except for the publish transition; a published
-- schedule may only be closed.
CREATE OR REPLACE FUNCTION public.wl_schedule_version_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  o jsonb;
  n jsonb;
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF pg_catalog.pg_trigger_depth() > 1 THEN
      RETURN OLD;
    END IF;
    RAISE EXCEPTION 'append-only: % rows cannot be deleted', TG_TABLE_NAME
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;
  o := pg_catalog.to_jsonb(OLD);
  n := pg_catalog.to_jsonb(NEW);
  IF OLD.status = 'DRAFT' AND NEW.status = 'PUBLISHED'
     AND (o - 'status' - 'notice_ref' - 'notice_recorded_at' - 'published_by' - 'published_at'
            - 'publish_intent_id' - 'publish_digest')
         IS NOT DISTINCT FROM
         (n - 'status' - 'notice_ref' - 'notice_recorded_at' - 'published_by' - 'published_at'
            - 'publish_intent_id' - 'publish_digest') THEN
    RETURN NEW;
  END IF;
  IF OLD.status = 'PUBLISHED'
     AND (o - 'effective_to') IS NOT DISTINCT FROM (n - 'effective_to')
     AND o ->> 'effective_to' IS NULL THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'append-only: a schedule is published once and only its end date may close'
    USING ERRCODE = 'integrity_constraint_violation';
END;
$$;

-- Ledger: serialize writers per (tenant, leaf, staff, leave type) and refuse a debit
-- that would take the SUM below zero, even for a direct-SQL writer.
CREATE OR REPLACE FUNCTION public.wl_leave_ledger_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  current_total numeric;
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(NEW.tenant_id::text || ':' || NEW.organization_id::text || ':' || NEW.staff_id::text || ':' || NEW.leave_type_ref, 0)
  );
  IF NEW.days < 0 THEN
    SELECT COALESCE(SUM(l.days), 0) INTO current_total
      FROM public.leave_balance_ledger l
     WHERE l.tenant_id = NEW.tenant_id
       AND l.organization_id = NEW.organization_id
       AND l.staff_id = NEW.staff_id
       AND l.leave_type_ref = NEW.leave_type_ref;
    IF current_total + NEW.days < 0 THEN
      RAISE EXCEPTION 'leave balance would become negative'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- Emergency records reconcile exactly once.
CREATE OR REPLACE FUNCTION public.wl_reconcile_once_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF pg_catalog.pg_trigger_depth() > 1 THEN
      RETURN OLD;
    END IF;
    RAISE EXCEPTION 'append-only: emergency leave records cannot be deleted'
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;
  IF OLD.reconciled_request_id IS NULL
     AND (pg_catalog.to_jsonb(OLD) - 'reconciled_request_id' - 'reconciled_at' - 'reconciled_by')
         IS NOT DISTINCT FROM
         (pg_catalog.to_jsonb(NEW) - 'reconciled_request_id' - 'reconciled_at' - 'reconciled_by') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'an emergency leave record reconciles exactly once'
    USING ERRCODE = 'integrity_constraint_violation';
END;
$$;

-- A typed reference is an identifier, never a link (BLUEPRINT 8.1): no scheme
-- prefix (`letters:` covers http:, data:, javascript:, mailto:), no protocol
-- relative `//host`, no control characters and no surrounding whitespace.
-- The DTO layer applies the same rule; this repeats it for direct-SQL writers.
CREATE OR REPLACE FUNCTION public.wl_is_reference(value text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = ''
AS $$
  SELECT value IS NOT NULL
     AND pg_catalog.length(value) > 0
     AND value = pg_catalog.btrim(value)
     AND value !~ '^[A-Za-z][A-Za-z0-9+.-]*:'
     AND value !~ '^//'
     AND value !~ '[[:cntrl:]]'
$$;

-- ---------------------------------------------------------------------------
-- Employment terms (BP-EMPLOYMENT-CHANGE-001)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.employment_term_versions (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL,
  staff_id           uuid NOT NULL,
  version            integer NOT NULL CHECK (version >= 1),
  effective_from     date NOT NULL,
  effective_to       date,
  schedule_ref       text,
  location_ref       text,
  compensation_ref   text,
  benefits_ref       text,
  reason             text NOT NULL,
  prior_version_id   uuid,
  corrects_version_id uuid,
  superseded_by_id   uuid,
  notice_ref         text,
  created_by         uuid NOT NULL,
  intent_id          uuid NOT NULL,
  request_digest     text NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT employment_term_versions_dates_chk CHECK (effective_to IS NULL OR effective_to >= effective_from),
  CONSTRAINT employment_term_versions_text_chk CHECK (
    char_length(reason) BETWEEN 1 AND 1000
    AND (schedule_ref IS NULL OR char_length(schedule_ref) <= 200)
    AND (location_ref IS NULL OR char_length(location_ref) <= 200)
    AND (compensation_ref IS NULL OR char_length(compensation_ref) <= 200)
    AND (benefits_ref IS NULL OR char_length(benefits_ref) <= 200)
    AND (notice_ref IS NULL OR char_length(notice_ref) <= 200)
  ),
  CONSTRAINT employment_term_versions_refs_chk CHECK (
    (schedule_ref IS NULL OR public.wl_is_reference(schedule_ref))
    AND (location_ref IS NULL OR public.wl_is_reference(location_ref))
    AND (compensation_ref IS NULL OR public.wl_is_reference(compensation_ref))
    AND (benefits_ref IS NULL OR public.wl_is_reference(benefits_ref))
    AND (notice_ref IS NULL OR public.wl_is_reference(notice_ref))
  ),
  CONSTRAINT employment_term_versions_staff_fk
    FOREIGN KEY (tenant_id, staff_id)
    REFERENCES public.staff (tenant_id, id),
  CONSTRAINT employment_term_versions_version_uq UNIQUE (tenant_id, organization_id, staff_id, version),
  CONSTRAINT employment_term_versions_intent_uq UNIQUE (tenant_id, intent_id),
  CONSTRAINT employment_term_versions_no_overlap
    EXCLUDE USING gist (organization_id WITH =, staff_id WITH =, daterange(effective_from, effective_to, '[]') WITH &&)
    WHERE (superseded_by_id IS NULL),
  CONSTRAINT employment_term_versions_prior_version_id_fk
    FOREIGN KEY (tenant_id, prior_version_id)
    REFERENCES public.employment_term_versions (tenant_id, id),
  CONSTRAINT employment_term_versions_corrects_version_id_fk
    FOREIGN KEY (tenant_id, corrects_version_id)
    REFERENCES public.employment_term_versions (tenant_id, id),
  CONSTRAINT employment_term_versions_superseded_by_id_fk
    FOREIGN KEY (tenant_id, superseded_by_id)
    REFERENCES public.employment_term_versions (tenant_id, id) DEFERRABLE INITIALLY DEFERRED,
  CONSTRAINT employment_term_versions_tenant_id_id_uq UNIQUE (tenant_id, id)
);
CREATE INDEX IF NOT EXISTS idx_employment_term_versions_staff
  ON public.employment_term_versions (tenant_id, organization_id, staff_id, version DESC);

DROP TRIGGER IF EXISTS employment_term_versions_guard ON public.employment_term_versions;
CREATE TRIGGER employment_term_versions_guard
  BEFORE UPDATE OR DELETE ON public.employment_term_versions
  FOR EACH ROW EXECUTE FUNCTION public.wl_closable_version_guard();

CREATE TABLE IF NOT EXISTS public.employment_notice_acknowledgements (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL,
  staff_id         uuid NOT NULL,
  term_version_id  uuid NOT NULL,
  kind             text NOT NULL CHECK (kind IN ('NOTICE', 'ACCEPTANCE')),
  acknowledged_by  uuid NOT NULL,
  on_behalf        boolean NOT NULL DEFAULT false,
  acknowledged_at  timestamptz NOT NULL DEFAULT now(),
  intent_id        uuid NOT NULL,
  request_digest   text NOT NULL,
  CONSTRAINT employment_notice_ack_staff_fk
    FOREIGN KEY (tenant_id, staff_id)
    REFERENCES public.staff (tenant_id, id),
  CONSTRAINT employment_notice_ack_kind_uq UNIQUE (term_version_id, kind),
  CONSTRAINT employment_notice_ack_intent_uq UNIQUE (tenant_id, intent_id),
  CONSTRAINT employment_notice_acknowledgements_term_version_id_fk
    FOREIGN KEY (tenant_id, term_version_id)
    REFERENCES public.employment_term_versions (tenant_id, id)
);
DROP TRIGGER IF EXISTS employment_notice_ack_guard ON public.employment_notice_acknowledgements;
CREATE TRIGGER employment_notice_ack_guard
  BEFORE UPDATE OR DELETE ON public.employment_notice_acknowledgements
  FOR EACH ROW EXECUTE FUNCTION public.wl_forbid_mutation();

-- ---------------------------------------------------------------------------
-- Work schedules (BP-EMPLOYMENT-WORK-SCHEDULE-001): planned work only. No column
-- here references an observation, a timesheet, a leave decision or payroll.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.work_schedule_versions (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  organization_id     uuid NOT NULL,
  staff_id            uuid NOT NULL,
  version             integer NOT NULL CHECK (version >= 1),
  effective_from      date NOT NULL,
  effective_to        date,
  status              text NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'PUBLISHED')),
  shifts              jsonb NOT NULL DEFAULT '[]'::jsonb,
  prior_version_id    uuid,
  notice_ref          text,
  notice_recorded_at  timestamptz,
  published_by        uuid,
  published_at        timestamptz,
  publish_intent_id   uuid,
  publish_digest      text,
  created_by          uuid NOT NULL,
  intent_id           uuid NOT NULL,
  request_digest      text NOT NULL,
  created_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT work_schedule_versions_dates_chk CHECK (effective_to IS NULL OR effective_to >= effective_from),
  CONSTRAINT work_schedule_versions_notice_ref_chk CHECK (
    notice_ref IS NULL OR (char_length(notice_ref) <= 200 AND public.wl_is_reference(notice_ref))
  ),
  CONSTRAINT work_schedule_versions_shifts_chk CHECK (
    jsonb_typeof(shifts) = 'array' AND jsonb_array_length(shifts) <= 28
  ),
  CONSTRAINT work_schedule_versions_notice_chk CHECK (
    status = 'DRAFT'
    OR (notice_ref IS NOT NULL AND notice_recorded_at IS NOT NULL
        AND published_by IS NOT NULL AND published_at IS NOT NULL
        AND publish_intent_id IS NOT NULL AND publish_digest IS NOT NULL)
  ),
  CONSTRAINT work_schedule_versions_staff_fk
    FOREIGN KEY (tenant_id, staff_id)
    REFERENCES public.staff (tenant_id, id),
  CONSTRAINT work_schedule_versions_version_uq UNIQUE (tenant_id, organization_id, staff_id, version),
  CONSTRAINT work_schedule_versions_intent_uq UNIQUE (tenant_id, intent_id),
  CONSTRAINT work_schedule_versions_publish_intent_uq UNIQUE (tenant_id, publish_intent_id),
  CONSTRAINT work_schedule_versions_no_overlap
    EXCLUDE USING gist (organization_id WITH =, staff_id WITH =, daterange(effective_from, effective_to, '[]') WITH &&)
    WHERE (status = 'PUBLISHED'),
  CONSTRAINT work_schedule_versions_prior_version_id_fk
    FOREIGN KEY (tenant_id, prior_version_id)
    REFERENCES public.work_schedule_versions (tenant_id, id),
  CONSTRAINT work_schedule_versions_tenant_id_id_uq UNIQUE (tenant_id, id)
);
CREATE INDEX IF NOT EXISTS idx_work_schedule_versions_staff
  ON public.work_schedule_versions (tenant_id, organization_id, staff_id, version DESC);
DROP TRIGGER IF EXISTS work_schedule_versions_guard ON public.work_schedule_versions;
CREATE TRIGGER work_schedule_versions_guard
  BEFORE UPDATE OR DELETE ON public.work_schedule_versions
  FOR EACH ROW EXECUTE FUNCTION public.wl_schedule_version_guard();

-- ---------------------------------------------------------------------------
-- Capture capabilities (BP-EMPLOYMENT-CLOCK-*-001): default OFF per leaf+channel.
-- LOCATION and BIOMETRIC can only be ON with both approval ids (CHECK).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.capture_capabilities (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                  uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  organization_id            uuid NOT NULL,
  channel                    text NOT NULL CHECK (channel IN ('MANUAL', 'QR', 'CARD', 'LOCATION', 'BIOMETRIC')),
  enabled                    boolean NOT NULL DEFAULT false,
  impact_assessment_id       text,
  accessible_alternative_id  text,
  updated_by                 uuid,
  created_at                 timestamptz NOT NULL DEFAULT now(),
  updated_at                 timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT capture_capabilities_scope_fk
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id),
  CONSTRAINT capture_capabilities_channel_uq UNIQUE (tenant_id, organization_id, channel),
  CONSTRAINT capture_capabilities_scope_id_uq UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT capture_capabilities_ids_chk CHECK (
    char_length(coalesce(impact_assessment_id, '')) <= 100
    AND char_length(coalesce(accessible_alternative_id, '')) <= 100
    AND (impact_assessment_id IS NULL OR public.wl_is_reference(impact_assessment_id))
    AND (accessible_alternative_id IS NULL OR public.wl_is_reference(accessible_alternative_id))
  ),
  CONSTRAINT capture_capabilities_monitoring_approval_chk CHECK (
    channel NOT IN ('LOCATION', 'BIOMETRIC')
    OR enabled = false
    OR (nullif(btrim(impact_assessment_id), '') IS NOT NULL
        AND nullif(btrim(accessible_alternative_id), '') IS NOT NULL)
  )
);

-- ---------------------------------------------------------------------------
-- Time observations (BP-EMPLOYMENT-TIME-EVIDENCE-001, -CLOCK-*-001)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.time_observations (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  organization_id        uuid NOT NULL,
  staff_id               uuid NOT NULL,
  source                 text NOT NULL CHECK (source IN ('MANUAL', 'QR', 'CARD', 'LOCATION', 'BIOMETRIC')),
  observed_at            timestamptz NOT NULL,
  recorded_at            timestamptz NOT NULL DEFAULT now(),
  uncertainty_seconds    integer NOT NULL CHECK (uncertainty_seconds BETWEEN 0 AND 604800),
  device_skew_seconds    integer,
  device_or_card_id      text,
  state                  text NOT NULL CHECK (state IN ('ACCEPTED', 'DISPUTED', 'GAP')),
  corrects_id            uuid,
  entered_by             uuid NOT NULL,
  capture_capability_id  uuid,
  note                   text CHECK (note IS NULL OR char_length(note) <= 500),
  intent_id              uuid NOT NULL,
  request_digest         text NOT NULL,
  CONSTRAINT time_observations_staff_fk
    FOREIGN KEY (tenant_id, staff_id)
    REFERENCES public.staff (tenant_id, id),
  CONSTRAINT time_observations_capability_fk
    FOREIGN KEY (tenant_id, organization_id, capture_capability_id)
    REFERENCES public.capture_capabilities (tenant_id, organization_id, id),
  CONSTRAINT time_observations_staff_id_uq UNIQUE (tenant_id, staff_id, id),
  CONSTRAINT time_observations_corrects_fk
    FOREIGN KEY (tenant_id, staff_id, corrects_id)
    REFERENCES public.time_observations (tenant_id, staff_id, id),
  CONSTRAINT time_observations_intent_uq UNIQUE (tenant_id, intent_id),
  CONSTRAINT time_observations_not_self_chk CHECK (corrects_id IS NULL OR corrects_id <> id),
  CONSTRAINT time_observations_monitoring_capability_chk CHECK (
    source NOT IN ('LOCATION', 'BIOMETRIC') OR capture_capability_id IS NOT NULL
  )
);
CREATE INDEX IF NOT EXISTS idx_time_observations_staff_time
  ON public.time_observations (tenant_id, staff_id, observed_at DESC);

-- LOCATION/BIOMETRIC rows are only admitted under an enabled capability of the
-- same channel that carries both approval ids (SC-003), even for direct SQL.
CREATE OR REPLACE FUNCTION public.wl_time_observation_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  cap record;
BEGIN
  IF NEW.source IN ('LOCATION', 'BIOMETRIC') THEN
    SELECT c.channel, c.enabled, c.impact_assessment_id, c.accessible_alternative_id
      INTO cap
      FROM public.capture_capabilities c
     WHERE c.id = NEW.capture_capability_id
       AND c.tenant_id = NEW.tenant_id
       AND c.organization_id = NEW.organization_id;
    IF NOT FOUND
       OR cap.channel IS DISTINCT FROM NEW.source
       OR cap.enabled IS NOT TRUE
       OR NULLIF(pg_catalog.btrim(cap.impact_assessment_id), '') IS NULL
       OR NULLIF(pg_catalog.btrim(cap.accessible_alternative_id), '') IS NULL THEN
      RAISE EXCEPTION 'monitoring capture needs an enabled capability with an impact assessment and an accessible alternative'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS time_observations_capability_guard ON public.time_observations;
CREATE TRIGGER time_observations_capability_guard
  BEFORE INSERT ON public.time_observations
  FOR EACH ROW EXECUTE FUNCTION public.wl_time_observation_guard();
DROP TRIGGER IF EXISTS time_observations_guard ON public.time_observations;
CREATE TRIGGER time_observations_guard
  BEFORE UPDATE OR DELETE ON public.time_observations
  FOR EACH ROW EXECUTE FUNCTION public.wl_forbid_mutation();

-- ---------------------------------------------------------------------------
-- Timesheets (BP-EMPLOYMENT-TIMESHEET-APPROVE-001)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.timesheets (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL,
  staff_id         uuid NOT NULL,
  period_start     date NOT NULL,
  period_end       date NOT NULL,
  current_version  integer NOT NULL DEFAULT 1 CHECK (current_version >= 1),
  created_by       uuid NOT NULL,
  intent_id        uuid NOT NULL,
  request_digest   text NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT timesheets_period_chk CHECK (period_end >= period_start AND period_end - period_start <= 62),
  CONSTRAINT timesheets_staff_fk
    FOREIGN KEY (tenant_id, staff_id)
    REFERENCES public.staff (tenant_id, id),
  CONSTRAINT timesheets_period_uq UNIQUE (tenant_id, organization_id, staff_id, period_start, period_end),
  CONSTRAINT timesheets_intent_uq UNIQUE (tenant_id, intent_id),
  CONSTRAINT timesheets_tenant_id_id_uq UNIQUE (tenant_id, id),
  CONSTRAINT timesheets_scope_uq UNIQUE (tenant_id, id, organization_id, staff_id)
);

CREATE TABLE IF NOT EXISTS public.timesheet_versions (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  organization_id   uuid NOT NULL,
  timesheet_id      uuid NOT NULL,
  staff_id          uuid NOT NULL,
  subject_user_id   uuid NOT NULL,
  version           integer NOT NULL CHECK (version >= 1),
  state             text NOT NULL CHECK (state IN ('DRAFT', 'CORRECTED', 'APPROVED')),
  entries           jsonb NOT NULL,
  flags             jsonb NOT NULL,
  approved_by       uuid,
  approved_at       timestamptz,
  prior_version_id  uuid,
  reason            text CHECK (reason IS NULL OR char_length(reason) <= 1000),
  created_by        uuid NOT NULL,
  intent_id         uuid NOT NULL,
  request_digest    text NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT timesheet_versions_entries_chk CHECK (jsonb_typeof(entries) = 'array' AND jsonb_array_length(entries) <= 93),
  CONSTRAINT timesheet_versions_approval_chk CHECK (
    (state = 'APPROVED') = (approved_by IS NOT NULL AND approved_at IS NOT NULL)
  ),
  CONSTRAINT timesheet_versions_separation_chk CHECK (approved_by IS NULL OR approved_by <> subject_user_id),
  CONSTRAINT timesheet_versions_staff_fk
    FOREIGN KEY (tenant_id, staff_id)
    REFERENCES public.staff (tenant_id, id),
  CONSTRAINT timesheet_versions_version_uq UNIQUE (timesheet_id, version),
  CONSTRAINT timesheet_versions_intent_uq UNIQUE (tenant_id, intent_id),
  CONSTRAINT timesheet_versions_timesheet_id_fk
    FOREIGN KEY (tenant_id, timesheet_id, organization_id, staff_id)
    REFERENCES public.timesheets (tenant_id, id, organization_id, staff_id),
  CONSTRAINT timesheet_versions_prior_version_id_fk
    FOREIGN KEY (tenant_id, prior_version_id)
    REFERENCES public.timesheet_versions (tenant_id, id),
  CONSTRAINT timesheet_versions_tenant_id_id_uq UNIQUE (tenant_id, id),
  CONSTRAINT timesheet_versions_scope_uq UNIQUE (tenant_id, id, organization_id, staff_id)
);
DROP TRIGGER IF EXISTS timesheet_versions_guard ON public.timesheet_versions;
CREATE TRIGGER timesheet_versions_guard
  BEFORE UPDATE OR DELETE ON public.timesheet_versions
  FOR EACH ROW EXECUTE FUNCTION public.wl_forbid_mutation();

-- ---------------------------------------------------------------------------
-- Leave (BP-EMPLOYMENT-LEAVE-001): policy versions, request versions, decisions,
-- ledger, restricted evidence, emergency records. staff_leave_requests stays the
-- request head and is extended in place (expand only).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.leave_policy_versions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL,
  version          integer NOT NULL CHECK (version >= 1),
  effective_from   date NOT NULL,
  effective_to     date,
  rules            jsonb NOT NULL CHECK (jsonb_typeof(rules) = 'object'),
  authority_ref    text NOT NULL CHECK (char_length(authority_ref) BETWEEN 1 AND 200),
  created_by       uuid NOT NULL,
  intent_id        uuid NOT NULL,
  request_digest   text NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT leave_policy_versions_dates_chk CHECK (effective_to IS NULL OR effective_to >= effective_from),
  CONSTRAINT leave_policy_versions_scope_fk
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id),
  CONSTRAINT leave_policy_versions_version_uq UNIQUE (tenant_id, organization_id, version),
  CONSTRAINT leave_policy_versions_intent_uq UNIQUE (tenant_id, intent_id),
  CONSTRAINT leave_policy_versions_no_overlap
    EXCLUDE USING gist (organization_id WITH =, daterange(effective_from, effective_to, '[]') WITH &&),
  CONSTRAINT leave_policy_versions_tenant_id_id_uq UNIQUE (tenant_id, id)
);
DROP TRIGGER IF EXISTS leave_policy_versions_guard ON public.leave_policy_versions;
CREATE TRIGGER leave_policy_versions_guard
  BEFORE UPDATE OR DELETE ON public.leave_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.wl_closable_version_guard();

ALTER TABLE public.staff_leave_requests
  ADD COLUMN IF NOT EXISTS organization_id uuid,
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS requested_days numeric(6, 2),
  ADD COLUMN IF NOT EXISTS decided_days numeric(6, 2),
  ADD COLUMN IF NOT EXISTS reason_category text,
  ADD COLUMN IF NOT EXISTS designated_decider_user_id uuid,
  ADD COLUMN IF NOT EXISTS intent_id uuid,
  ADD COLUMN IF NOT EXISTS request_digest text;

-- Children pin the request's leaf and employee, not only its tenant.
CREATE UNIQUE INDEX IF NOT EXISTS staff_leave_requests_scope_uq
  ON public.staff_leave_requests (tenant_id, id, organization_id, staff_id);

UPDATE public.staff_leave_requests r
   SET organization_id = s.organization_id,
       requested_days = COALESCE(r.requested_days, r.total_days),
       decided_days = CASE WHEN r.status = 'approved' THEN COALESCE(r.decided_days, r.total_days) ELSE r.decided_days END
  FROM public.staff s
 WHERE s.id = r.staff_id
   AND s.tenant_id = r.tenant_id
   AND (r.organization_id IS NULL OR r.requested_days IS NULL);

-- Rows written by the legacy create path still get their leaf and day count.
CREATE OR REPLACE FUNCTION public.wl_leave_request_defaults()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.organization_id IS NULL THEN
    SELECT s.organization_id INTO NEW.organization_id
      FROM public.staff s
     WHERE s.id = NEW.staff_id AND s.tenant_id = NEW.tenant_id;
  END IF;
  IF NEW.requested_days IS NULL THEN
    NEW.requested_days := NEW.total_days;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS staff_leave_requests_defaults ON public.staff_leave_requests;
CREATE TRIGGER staff_leave_requests_defaults
  BEFORE INSERT ON public.staff_leave_requests
  FOR EACH ROW EXECUTE FUNCTION public.wl_leave_request_defaults();

CREATE UNIQUE INDEX IF NOT EXISTS staff_leave_requests_tenant_intent_uq
  ON public.staff_leave_requests (tenant_id, intent_id)
  WHERE intent_id IS NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'staff_leave_requests_status_chk'
       AND conrelid = 'public.staff_leave_requests'::regclass
  ) THEN
    ALTER TABLE public.staff_leave_requests
      ADD CONSTRAINT staff_leave_requests_status_chk
      CHECK (status IS NULL OR status IN ('pending', 'approved', 'partially_approved', 'rejected', 'cancelled'))
      NOT VALID;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'staff_leave_requests_scope_fk'
       AND conrelid = 'public.staff_leave_requests'::regclass
  ) THEN
    ALTER TABLE public.staff_leave_requests
      ADD CONSTRAINT staff_leave_requests_scope_fk
      FOREIGN KEY (tenant_id, organization_id)
      REFERENCES public.organizations (tenant_id, id)
      NOT VALID;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_staff_leave_requests_keyset
  ON public.staff_leave_requests (tenant_id, created_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS public.leave_request_versions (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  organization_id   uuid NOT NULL,
  leave_request_id  uuid NOT NULL,
  staff_id          uuid NOT NULL,
  version           integer NOT NULL CHECK (version >= 1),
  state             text NOT NULL CHECK (state IN ('pending', 'approved', 'partially_approved', 'rejected', 'cancelled')),
  leave_type_ref    text NOT NULL CHECK (char_length(leave_type_ref) BETWEEN 1 AND 50),
  start_date        date NOT NULL,
  end_date          date NOT NULL,
  requested_days    numeric(6, 2) NOT NULL CHECK (requested_days > 0),
  decided_days      numeric(6, 2),
  reason_category   text,
  created_by        uuid NOT NULL,
  intent_id         uuid NOT NULL,
  request_digest    text NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT leave_request_versions_dates_chk CHECK (end_date >= start_date),
  CONSTRAINT leave_request_versions_staff_fk
    FOREIGN KEY (tenant_id, staff_id)
    REFERENCES public.staff (tenant_id, id),
  CONSTRAINT leave_request_versions_version_uq UNIQUE (leave_request_id, version),
  CONSTRAINT leave_request_versions_intent_uq UNIQUE (tenant_id, intent_id),
  CONSTRAINT leave_request_versions_leave_request_id_fk
    FOREIGN KEY (tenant_id, leave_request_id, organization_id, staff_id)
    REFERENCES public.staff_leave_requests (tenant_id, id, organization_id, staff_id),
  CONSTRAINT leave_request_versions_tenant_id_id_uq UNIQUE (tenant_id, id),
  CONSTRAINT leave_request_versions_scope_uq UNIQUE (tenant_id, id, organization_id, staff_id)
);
CREATE INDEX IF NOT EXISTS idx_leave_request_versions_request
  ON public.leave_request_versions (tenant_id, leave_request_id, version DESC);
DROP TRIGGER IF EXISTS leave_request_versions_guard ON public.leave_request_versions;
CREATE TRIGGER leave_request_versions_guard
  BEFORE UPDATE OR DELETE ON public.leave_request_versions
  FOR EACH ROW EXECUTE FUNCTION public.wl_forbid_mutation();

CREATE TABLE IF NOT EXISTS public.leave_decisions (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                 uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  organization_id           uuid NOT NULL,
  leave_request_id          uuid NOT NULL,
  leave_request_version_id  uuid NOT NULL,
  staff_id                  uuid NOT NULL,
  decision                  text NOT NULL CHECK (decision IN ('APPROVED', 'PARTIAL', 'REJECTED', 'CANCELLED')),
  approved_days             numeric(6, 2) NOT NULL DEFAULT 0 CHECK (approved_days >= 0),
  requested_by_user_id      uuid NOT NULL,
  decided_by                uuid NOT NULL,
  reason                    text CHECK (reason IS NULL OR char_length(reason) <= 500),
  cutoff_applied            boolean NOT NULL DEFAULT false,
  conflict_check            jsonb NOT NULL DEFAULT '{}'::jsonb,
  intent_id                 uuid NOT NULL,
  request_digest            text NOT NULL,
  created_at                timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT leave_decisions_separation_chk CHECK (decided_by <> requested_by_user_id OR decision = 'CANCELLED'),
  CONSTRAINT leave_decisions_staff_fk
    FOREIGN KEY (tenant_id, staff_id)
    REFERENCES public.staff (tenant_id, id),
  CONSTRAINT leave_decisions_one_per_version_uq UNIQUE (leave_request_version_id),
  CONSTRAINT leave_decisions_intent_uq UNIQUE (tenant_id, intent_id),
  CONSTRAINT leave_decisions_leave_request_id_fk
    FOREIGN KEY (tenant_id, leave_request_id, organization_id, staff_id)
    REFERENCES public.staff_leave_requests (tenant_id, id, organization_id, staff_id),
  CONSTRAINT leave_decisions_leave_request_version_id_fk
    FOREIGN KEY (tenant_id, leave_request_version_id, organization_id, staff_id)
    REFERENCES public.leave_request_versions (tenant_id, id, organization_id, staff_id),
  CONSTRAINT leave_decisions_tenant_id_id_uq UNIQUE (tenant_id, id),
  CONSTRAINT leave_decisions_scope_uq UNIQUE (tenant_id, id, organization_id, staff_id)
);
CREATE INDEX IF NOT EXISTS idx_leave_decisions_request
  ON public.leave_decisions (tenant_id, leave_request_id);
DROP TRIGGER IF EXISTS leave_decisions_guard ON public.leave_decisions;
CREATE TRIGGER leave_decisions_guard
  BEFORE UPDATE OR DELETE ON public.leave_decisions
  FOR EACH ROW EXECUTE FUNCTION public.wl_forbid_mutation();

CREATE TABLE IF NOT EXISTS public.leave_balance_ledger (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                 uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  organization_id           uuid NOT NULL,
  staff_id                  uuid NOT NULL,
  leave_type_ref            text NOT NULL CHECK (char_length(leave_type_ref) BETWEEN 1 AND 50),
  entry_type                text NOT NULL CHECK (entry_type IN ('OPENING_LEGACY', 'ACCRUAL', 'ADJUSTMENT', 'DEBIT', 'REFUND', 'EXPIRY')),
  days                      numeric(6, 2) NOT NULL CHECK (days <> 0),
  provenance                text NOT NULL CHECK (provenance IN ('POLICY', 'LEGACY', 'MANUAL')),
  policy_version_id         uuid,
  leave_request_version_id  uuid,
  reason                    text CHECK (reason IS NULL OR char_length(reason) <= 500),
  effective_on              date NOT NULL,
  intent_id                 uuid NOT NULL,
  created_by                uuid NOT NULL,
  created_at                timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT leave_balance_ledger_sign_chk CHECK (
    (entry_type IN ('DEBIT', 'EXPIRY') AND days < 0)
    OR (entry_type IN ('OPENING_LEGACY', 'ACCRUAL', 'REFUND') AND days > 0)
    OR entry_type = 'ADJUSTMENT'
  ),
  CONSTRAINT leave_balance_ledger_request_chk CHECK (
    (entry_type IN ('DEBIT', 'REFUND')) = (leave_request_version_id IS NOT NULL)
  ),
  CONSTRAINT leave_balance_ledger_legacy_chk CHECK (entry_type <> 'OPENING_LEGACY' OR provenance = 'LEGACY'),
  CONSTRAINT leave_balance_ledger_staff_fk
    FOREIGN KEY (tenant_id, staff_id)
    REFERENCES public.staff (tenant_id, id),
  CONSTRAINT leave_balance_ledger_intent_uq UNIQUE (tenant_id, staff_id, intent_id),
  CONSTRAINT leave_balance_ledger_policy_version_id_fk
    FOREIGN KEY (tenant_id, policy_version_id)
    REFERENCES public.leave_policy_versions (tenant_id, id),
  CONSTRAINT leave_balance_ledger_leave_request_version_id_fk
    FOREIGN KEY (tenant_id, leave_request_version_id, organization_id, staff_id)
    REFERENCES public.leave_request_versions (tenant_id, id, organization_id, staff_id)
);
CREATE INDEX IF NOT EXISTS idx_leave_balance_ledger_balance
  ON public.leave_balance_ledger (tenant_id, organization_id, staff_id, leave_type_ref);
DROP TRIGGER IF EXISTS leave_balance_ledger_guard ON public.leave_balance_ledger;
CREATE TRIGGER leave_balance_ledger_guard
  BEFORE UPDATE OR DELETE ON public.leave_balance_ledger
  FOR EACH ROW EXECUTE FUNCTION public.wl_forbid_mutation();
DROP TRIGGER IF EXISTS leave_balance_ledger_nonnegative ON public.leave_balance_ledger;
CREATE TRIGGER leave_balance_ledger_nonnegative
  BEFORE INSERT ON public.leave_balance_ledger
  FOR EACH ROW EXECUTE FUNCTION public.wl_leave_ledger_guard();

-- Restricted partition: category plus a typed reference. No URL column, and a
-- CHECK refuses anything shaped like one.
CREATE TABLE IF NOT EXISTS public.leave_evidence (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  organization_id   uuid NOT NULL,
  leave_request_id  uuid NOT NULL,
  staff_id          uuid NOT NULL,
  category          text NOT NULL CHECK (category IN ('HEALTH', 'PREGNANCY', 'DISABILITY', 'FAMILY', 'BEREAVEMENT', 'OTHER')),
  evidence_ref      text NOT NULL,
  recorded_by       uuid NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT leave_evidence_ref_chk CHECK (
    char_length(evidence_ref) BETWEEN 1 AND 200
    AND public.wl_is_reference(evidence_ref)
  ),
  CONSTRAINT leave_evidence_staff_fk
    FOREIGN KEY (tenant_id, staff_id)
    REFERENCES public.staff (tenant_id, id),
  CONSTRAINT leave_evidence_category_uq UNIQUE (leave_request_id, category),
  CONSTRAINT leave_evidence_leave_request_id_fk
    FOREIGN KEY (tenant_id, leave_request_id, organization_id, staff_id)
    REFERENCES public.staff_leave_requests (tenant_id, id, organization_id, staff_id)
);
DROP TRIGGER IF EXISTS leave_evidence_guard ON public.leave_evidence;
CREATE TRIGGER leave_evidence_guard
  BEFORE UPDATE OR DELETE ON public.leave_evidence
  FOR EACH ROW EXECUTE FUNCTION public.wl_forbid_mutation();

CREATE TABLE IF NOT EXISTS public.manual_emergency_leave_records (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  organization_id        uuid NOT NULL,
  staff_id               uuid NOT NULL,
  leave_type_ref         text NOT NULL CHECK (char_length(leave_type_ref) BETWEEN 1 AND 50),
  start_date             date NOT NULL,
  end_date               date NOT NULL,
  paper_ref              text NOT NULL CHECK (char_length(paper_ref) BETWEEN 1 AND 200 AND public.wl_is_reference(paper_ref)),
  recorded_by            uuid NOT NULL,
  recorded_at            timestamptz NOT NULL DEFAULT now(),
  reconciled_request_id  uuid UNIQUE,
  reconciled_at          timestamptz,
  reconciled_by          uuid,
  intent_id              uuid NOT NULL,
  request_digest         text NOT NULL,
  CONSTRAINT manual_emergency_leave_dates_chk CHECK (end_date >= start_date),
  CONSTRAINT manual_emergency_leave_reconciled_chk CHECK ((reconciled_request_id IS NULL) = (reconciled_at IS NULL)),
  CONSTRAINT manual_emergency_leave_staff_fk
    FOREIGN KEY (tenant_id, staff_id)
    REFERENCES public.staff (tenant_id, id),
  CONSTRAINT manual_emergency_leave_intent_uq UNIQUE (tenant_id, intent_id),
  CONSTRAINT manual_emergency_leave_records_reconciled_request_id_fk
    FOREIGN KEY (tenant_id, reconciled_request_id, organization_id, staff_id)
    REFERENCES public.staff_leave_requests (tenant_id, id, organization_id, staff_id)
);
DROP TRIGGER IF EXISTS manual_emergency_leave_guard ON public.manual_emergency_leave_records;
CREATE TRIGGER manual_emergency_leave_guard
  BEFORE UPDATE OR DELETE ON public.manual_emergency_leave_records
  FOR EACH ROW EXECUTE FUNCTION public.wl_reconcile_once_guard();

-- ---------------------------------------------------------------------------
-- Performance (BP-EMPLOYMENT-PERFORMANCE-001): no foreign key to pay,
-- discipline, promotion or termination tables.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.performance_criteria_versions (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL,
  version            integer NOT NULL CHECK (version >= 1),
  effective_from     date NOT NULL,
  criteria           jsonb NOT NULL CHECK (jsonb_typeof(criteria) = 'array' AND jsonb_array_length(criteria) BETWEEN 1 AND 50),
  permitted_sources  text[] NOT NULL DEFAULT '{}',
  published_by       uuid NOT NULL,
  intent_id          uuid NOT NULL,
  request_digest     text NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT performance_criteria_scope_fk
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id),
  CONSTRAINT performance_criteria_version_uq UNIQUE (tenant_id, organization_id, version),
  CONSTRAINT performance_criteria_intent_uq UNIQUE (tenant_id, intent_id),
  CONSTRAINT performance_criteria_sources_chk CHECK (
    NOT (permitted_sources && ARRAY['HEALTH', 'PROTECTED_TRAIT', 'OPAQUE_ANALYTIC']::text[])
  ),
  CONSTRAINT performance_criteria_versions_tenant_id_id_uq UNIQUE (tenant_id, id)
);
DROP TRIGGER IF EXISTS performance_criteria_versions_guard ON public.performance_criteria_versions;
CREATE TRIGGER performance_criteria_versions_guard
  BEFORE UPDATE OR DELETE ON public.performance_criteria_versions
  FOR EACH ROW EXECUTE FUNCTION public.wl_forbid_mutation();

CREATE TABLE IF NOT EXISTS public.performance_assessments (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL,
  staff_id         uuid NOT NULL,
  subject_user_id  uuid NOT NULL,
  current_version  integer NOT NULL DEFAULT 1 CHECK (current_version >= 1),
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT performance_assessments_staff_fk
    FOREIGN KEY (tenant_id, staff_id)
    REFERENCES public.staff (tenant_id, id),
  CONSTRAINT performance_assessments_tenant_id_id_uq UNIQUE (tenant_id, id),
  CONSTRAINT performance_assessments_scope_uq UNIQUE (tenant_id, id, organization_id, staff_id)
);

CREATE TABLE IF NOT EXISTS public.performance_assessment_versions (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  organization_id      uuid NOT NULL,
  assessment_id        uuid NOT NULL,
  staff_id             uuid NOT NULL,
  subject_user_id      uuid NOT NULL,
  version              integer NOT NULL CHECK (version >= 1),
  criteria_version_id  uuid NOT NULL,
  assessor_user_id     uuid NOT NULL,
  purpose              text NOT NULL CHECK (purpose IN ('PERFORMANCE_REVIEW', 'DEVELOPMENT')),
  ratings              jsonb NOT NULL,
  reasons              text NOT NULL CHECK (char_length(reasons) BETWEEN 1 AND 4000),
  source_versions      jsonb NOT NULL DEFAULT '[]'::jsonb,
  conflict_check       jsonb NOT NULL,
  corrects_version     integer,
  intent_id            uuid NOT NULL,
  request_digest       text NOT NULL,
  created_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT performance_assessment_separation_chk CHECK (assessor_user_id <> subject_user_id),
  CONSTRAINT performance_assessment_correction_chk CHECK (corrects_version IS NULL OR corrects_version < version),
  CONSTRAINT performance_assessment_staff_fk
    FOREIGN KEY (tenant_id, staff_id)
    REFERENCES public.staff (tenant_id, id),
  CONSTRAINT performance_assessment_version_uq UNIQUE (assessment_id, version),
  CONSTRAINT performance_assessment_intent_uq UNIQUE (tenant_id, intent_id),
  CONSTRAINT performance_assessment_versions_assessment_id_fk
    FOREIGN KEY (tenant_id, assessment_id, organization_id, staff_id)
    REFERENCES public.performance_assessments (tenant_id, id, organization_id, staff_id),
  CONSTRAINT performance_assessment_versions_criteria_version_id_fk
    FOREIGN KEY (tenant_id, criteria_version_id)
    REFERENCES public.performance_criteria_versions (tenant_id, id)
);
DROP TRIGGER IF EXISTS performance_assessment_versions_guard ON public.performance_assessment_versions;
CREATE TRIGGER performance_assessment_versions_guard
  BEFORE UPDATE OR DELETE ON public.performance_assessment_versions
  FOR EACH ROW EXECUTE FUNCTION public.wl_forbid_mutation();

-- Mutable heads (timesheets, performance_assessments): the only permitted change
-- is current_version moving forward by exactly one, and the version it names must
-- exist by commit (the version row may be written after the head moves inside the
-- same transaction, hence the deferred check). A head is never deleted directly.
CREATE OR REPLACE FUNCTION public.wl_head_advance_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF pg_catalog.pg_trigger_depth() > 1 THEN
      RETURN OLD;
    END IF;
    RAISE EXCEPTION 'append-only: % rows cannot be deleted', TG_TABLE_NAME
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;
  IF (pg_catalog.to_jsonb(OLD) - 'current_version') IS DISTINCT FROM (pg_catalog.to_jsonb(NEW) - 'current_version')
     OR NEW.current_version IS DISTINCT FROM OLD.current_version + 1 THEN
    RAISE EXCEPTION '%: only current_version may change, forward by one', TG_TABLE_NAME
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.wl_head_version_exists_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  found boolean;
BEGIN
  IF TG_TABLE_NAME = 'timesheets' THEN
    SELECT EXISTS (
      SELECT 1 FROM public.timesheet_versions v
       WHERE v.tenant_id = NEW.tenant_id AND v.timesheet_id = NEW.id AND v.version = NEW.current_version
    ) INTO found;
  ELSE
    SELECT EXISTS (
      SELECT 1 FROM public.performance_assessment_versions v
       WHERE v.tenant_id = NEW.tenant_id AND v.assessment_id = NEW.id AND v.version = NEW.current_version
    ) INTO found;
  END IF;
  IF found IS NOT TRUE THEN
    RAISE EXCEPTION '%: current_version % has no version row', TG_TABLE_NAME, NEW.current_version
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS timesheets_head_guard ON public.timesheets;
CREATE TRIGGER timesheets_head_guard
  BEFORE UPDATE OR DELETE ON public.timesheets
  FOR EACH ROW EXECUTE FUNCTION public.wl_head_advance_guard();
DROP TRIGGER IF EXISTS timesheets_head_version_exists ON public.timesheets;
CREATE CONSTRAINT TRIGGER timesheets_head_version_exists
  AFTER INSERT OR UPDATE ON public.timesheets
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.wl_head_version_exists_guard();
DROP TRIGGER IF EXISTS performance_assessments_head_guard ON public.performance_assessments;
CREATE TRIGGER performance_assessments_head_guard
  BEFORE UPDATE OR DELETE ON public.performance_assessments
  FOR EACH ROW EXECUTE FUNCTION public.wl_head_advance_guard();
DROP TRIGGER IF EXISTS performance_assessments_head_version_exists ON public.performance_assessments;
CREATE CONSTRAINT TRIGGER performance_assessments_head_version_exists
  AFTER INSERT OR UPDATE ON public.performance_assessments
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.wl_head_version_exists_guard();

CREATE TABLE IF NOT EXISTS public.performance_responses (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  organization_id     uuid NOT NULL,
  assessment_id       uuid NOT NULL,
  assessment_version  integer NOT NULL CHECK (assessment_version >= 1),
  staff_id            uuid NOT NULL,
  kind                text NOT NULL CHECK (kind IN ('RESPONSE', 'ACCOMMODATION', 'APPEAL')),
  body                text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 4000),
  created_by          uuid NOT NULL,
  intent_id           uuid NOT NULL,
  request_digest      text NOT NULL,
  created_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT performance_responses_staff_fk
    FOREIGN KEY (tenant_id, staff_id)
    REFERENCES public.staff (tenant_id, id),
  CONSTRAINT performance_responses_intent_uq UNIQUE (tenant_id, intent_id),
  CONSTRAINT performance_responses_assessment_id_fk
    FOREIGN KEY (tenant_id, assessment_id, organization_id, staff_id)
    REFERENCES public.performance_assessments (tenant_id, id, organization_id, staff_id)
);
DROP TRIGGER IF EXISTS performance_responses_guard ON public.performance_responses;
CREATE TRIGGER performance_responses_guard
  BEFORE UPDATE OR DELETE ON public.performance_responses
  FOR EACH ROW EXECUTE FUNCTION public.wl_forbid_mutation();

-- ---------------------------------------------------------------------------
-- Payroll cohort: the authoritative, tenant- and leaf-scoped target of a payroll
-- time input. Payroll (BPA-PAYROLL) owns creating and freezing cohorts; this
-- feature only admits inputs into a FROZEN one, so an unknown, foreign-leaf or
-- still-open cohort id is refused (foreign key plus guard below).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payroll_cohorts (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  status          text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'FROZEN')),
  frozen_at       timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT payroll_cohorts_frozen_chk CHECK ((status = 'FROZEN') = (frozen_at IS NOT NULL)),
  CONSTRAINT payroll_cohorts_organization_fk
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id),
  CONSTRAINT payroll_cohorts_scope_uq UNIQUE (tenant_id, organization_id, id)
);

-- ---------------------------------------------------------------------------
-- Payroll time input (BP-PAYROLL-TIME-INPUT-001)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payroll_time_inputs (
  id                            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                     uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  organization_id               uuid NOT NULL,
  staff_id                      uuid NOT NULL,
  cohort_id                     uuid NOT NULL,
  source_kind                   text NOT NULL CHECK (source_kind IN ('TIMESHEET', 'LEAVE')),
  source_timesheet_version_id   uuid,
  source_leave_decision_id      uuid,
  unit                          text NOT NULL CHECK (unit IN ('MINUTES', 'DAYS')),
  quantity                      numeric(10, 2) NOT NULL CHECK (quantity > 0),
  adjusts_id                    uuid,
  policy_ref                    text NOT NULL CHECK (char_length(policy_ref) BETWEEN 1 AND 200),
  created_by                    uuid NOT NULL,
  intent_id                     uuid NOT NULL,
  request_digest                text NOT NULL,
  created_at                    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT payroll_time_inputs_source_chk CHECK (
    (source_kind = 'TIMESHEET' AND source_timesheet_version_id IS NOT NULL AND source_leave_decision_id IS NULL AND unit = 'MINUTES')
    OR (source_kind = 'LEAVE' AND source_leave_decision_id IS NOT NULL AND source_timesheet_version_id IS NULL AND unit = 'DAYS')
  ),
  CONSTRAINT payroll_time_inputs_staff_fk
    FOREIGN KEY (tenant_id, staff_id)
    REFERENCES public.staff (tenant_id, id),
  CONSTRAINT payroll_time_inputs_cohort_fk
    FOREIGN KEY (tenant_id, organization_id, cohort_id)
    REFERENCES public.payroll_cohorts (tenant_id, organization_id, id),
  CONSTRAINT payroll_time_inputs_intent_uq UNIQUE (tenant_id, intent_id),
  CONSTRAINT payroll_time_inputs_source_timesheet_version_id_fk
    FOREIGN KEY (tenant_id, source_timesheet_version_id, organization_id, staff_id)
    REFERENCES public.timesheet_versions (tenant_id, id, organization_id, staff_id),
  CONSTRAINT payroll_time_inputs_source_leave_decision_id_fk
    FOREIGN KEY (tenant_id, source_leave_decision_id, organization_id, staff_id)
    REFERENCES public.leave_decisions (tenant_id, id, organization_id, staff_id),
  CONSTRAINT payroll_time_inputs_adjusts_id_fk
    FOREIGN KEY (tenant_id, adjusts_id)
    REFERENCES public.payroll_time_inputs (tenant_id, id),
  CONSTRAINT payroll_time_inputs_tenant_id_id_uq UNIQUE (tenant_id, id)
);
CREATE UNIQUE INDEX IF NOT EXISTS payroll_time_inputs_slot_uq
  ON public.payroll_time_inputs (cohort_id, staff_id, source_kind)
  WHERE adjusts_id IS NULL;

-- A payroll input is admitted only from an APPROVED source of the same
-- employee that is still CURRENT: the timesheet version the head points at, or
-- the leave decision the request still stands on (no later decision or
-- cancellation, head still approved). The source head is locked FOR SHARE so a
-- concurrent correction or cancellation either commits first (and this insert is
-- refused) or waits until this input commits (and then is a later, attributable
-- adjustment) -- it can never slip between the check and the commit.
CREATE OR REPLACE FUNCTION public.wl_payroll_input_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  src_ok boolean;
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM public.payroll_cohorts c
     WHERE c.id = NEW.cohort_id
       AND c.tenant_id = NEW.tenant_id
       AND c.organization_id = NEW.organization_id
       AND c.status = 'FROZEN'
  ) THEN
    RAISE EXCEPTION 'payroll admits inputs only into a frozen cohort of the same tenant and leaf'
      USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.source_kind = 'TIMESHEET' THEN
    PERFORM 1
      FROM public.timesheet_versions v
      JOIN public.timesheets t ON t.id = v.timesheet_id
     WHERE v.id = NEW.source_timesheet_version_id
       FOR SHARE OF t;
    SELECT (v.state = 'APPROVED'
            AND v.version = t.current_version
            AND v.staff_id = NEW.staff_id
            AND v.tenant_id = NEW.tenant_id) INTO src_ok
      FROM public.timesheet_versions v
      JOIN public.timesheets t ON t.id = v.timesheet_id
     WHERE v.id = NEW.source_timesheet_version_id;
  ELSE
    PERFORM 1
      FROM public.leave_decisions d
      JOIN public.staff_leave_requests r ON r.id = d.leave_request_id
     WHERE d.id = NEW.source_leave_decision_id
       FOR SHARE OF r;
    SELECT (d.decision IN ('APPROVED', 'PARTIAL')
            AND d.staff_id = NEW.staff_id
            AND d.tenant_id = NEW.tenant_id
            AND r.tenant_id = d.tenant_id
            AND r.status IN ('approved', 'partially_approved')
            AND r.version = dv.version + 1
            AND NOT EXISTS (
              SELECT 1
                FROM public.leave_decisions later
                JOIN public.leave_request_versions lv ON lv.id = later.leave_request_version_id
               WHERE later.leave_request_id = d.leave_request_id
                 AND later.tenant_id = d.tenant_id
                 AND lv.version > dv.version
            )) INTO src_ok
      FROM public.leave_decisions d
      JOIN public.leave_request_versions dv ON dv.id = d.leave_request_version_id
      JOIN public.staff_leave_requests r ON r.id = d.leave_request_id
     WHERE d.id = NEW.source_leave_decision_id;
  END IF;
  IF src_ok IS NOT TRUE THEN
    RAISE EXCEPTION 'payroll admits only approved, current source versions of the same employee'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS payroll_time_inputs_source_guard ON public.payroll_time_inputs;
CREATE TRIGGER payroll_time_inputs_source_guard
  BEFORE INSERT ON public.payroll_time_inputs
  FOR EACH ROW EXECUTE FUNCTION public.wl_payroll_input_guard();
DROP TRIGGER IF EXISTS payroll_time_inputs_guard ON public.payroll_time_inputs;
CREATE TRIGGER payroll_time_inputs_guard
  BEFORE UPDATE OR DELETE ON public.payroll_time_inputs
  FOR EACH ROW EXECUTE FUNCTION public.wl_forbid_mutation();

-- A NEW row is recorded under the employee's CURRENT leaf. The foreign keys to
-- staff no longer carry the leaf (a transfer must be able to move
-- staff.organization_id past the history), so this insert-only guard keeps the
-- rule for writes; a row already recorded keeps the leaf it was written under.
CREATE OR REPLACE FUNCTION public.wl_staff_current_leaf_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM public.staff s
     WHERE s.id = NEW.staff_id
       AND s.tenant_id = NEW.tenant_id
       AND s.organization_id = NEW.organization_id
  ) THEN
    RAISE EXCEPTION 'a new % row is recorded under the employee''s current leaf', TG_TABLE_NAME
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS employment_term_versions_leaf_guard ON public.employment_term_versions;
CREATE TRIGGER employment_term_versions_leaf_guard
  BEFORE INSERT ON public.employment_term_versions
  FOR EACH ROW EXECUTE FUNCTION public.wl_staff_current_leaf_guard();
DROP TRIGGER IF EXISTS work_schedule_versions_leaf_guard ON public.work_schedule_versions;
CREATE TRIGGER work_schedule_versions_leaf_guard
  BEFORE INSERT ON public.work_schedule_versions
  FOR EACH ROW EXECUTE FUNCTION public.wl_staff_current_leaf_guard();
DROP TRIGGER IF EXISTS time_observations_leaf_guard ON public.time_observations;
CREATE TRIGGER time_observations_leaf_guard
  BEFORE INSERT ON public.time_observations
  FOR EACH ROW EXECUTE FUNCTION public.wl_staff_current_leaf_guard();
DROP TRIGGER IF EXISTS timesheets_leaf_guard ON public.timesheets;
CREATE TRIGGER timesheets_leaf_guard
  BEFORE INSERT ON public.timesheets
  FOR EACH ROW EXECUTE FUNCTION public.wl_staff_current_leaf_guard();
DROP TRIGGER IF EXISTS performance_assessments_leaf_guard ON public.performance_assessments;
CREATE TRIGGER performance_assessments_leaf_guard
  BEFORE INSERT ON public.performance_assessments
  FOR EACH ROW EXECUTE FUNCTION public.wl_staff_current_leaf_guard();
DROP TRIGGER IF EXISTS manual_emergency_leave_records_leaf_guard ON public.manual_emergency_leave_records;
CREATE TRIGGER manual_emergency_leave_records_leaf_guard
  BEFORE INSERT ON public.manual_emergency_leave_records
  FOR EACH ROW EXECUTE FUNCTION public.wl_staff_current_leaf_guard();
DROP TRIGGER IF EXISTS payroll_time_inputs_leaf_guard ON public.payroll_time_inputs;
CREATE TRIGGER payroll_time_inputs_leaf_guard
  BEFORE INSERT ON public.payroll_time_inputs
  FOR EACH ROW EXECUTE FUNCTION public.wl_staff_current_leaf_guard();

-- ---------------------------------------------------------------------------
-- Backfill (idempotent). Legacy balances become LEGACY ledger openings (latest
-- year per staff and type); legacy requests get a version-1 snapshot.
-- ---------------------------------------------------------------------------
INSERT INTO public.leave_request_versions
  (tenant_id, organization_id, leave_request_id, staff_id, version, state, leave_type_ref,
   start_date, end_date, requested_days, decided_days, reason_category, created_by, intent_id, request_digest)
SELECT r.tenant_id, s.organization_id, r.id, r.staff_id, 1,
       CASE WHEN r.status IN ('pending', 'approved', 'partially_approved', 'rejected', 'cancelled') THEN r.status ELSE 'pending' END,
       r.leave_type, r.start_date, r.end_date, GREATEST(r.total_days, 1)::numeric(6, 2),
       CASE WHEN r.status = 'approved' THEN r.total_days::numeric(6, 2) END,
       NULL, COALESCE(r.approved_by, s.user_id),
       md5('legacy-request:' || r.id::text)::uuid, 'legacy'
  FROM public.staff_leave_requests r
  JOIN public.staff s ON s.id = r.staff_id AND s.tenant_id = r.tenant_id
 WHERE r.end_date >= r.start_date
ON CONFLICT (tenant_id, intent_id) DO NOTHING;

INSERT INTO public.leave_balance_ledger
  (tenant_id, organization_id, staff_id, leave_type_ref, entry_type, days, provenance, reason,
   effective_on, intent_id, created_by)
SELECT b.tenant_id, s.organization_id, b.staff_id, b.leave_type, 'OPENING_LEGACY',
       b.remaining_days::numeric(6, 2), 'LEGACY',
       'Opening balance carried from staff_leave_balances (year ' || b.year::text || '); not confirmed by policy',
       make_date(b.year, 1, 1),
       md5('legacy-balance:' || b.id::text)::uuid,
       '00000000-0000-0000-0000-000000000000'::uuid
  FROM (
    SELECT DISTINCT ON (staff_id, leave_type) *
      FROM public.staff_leave_balances
     ORDER BY staff_id, leave_type, year DESC
  ) b
  JOIN public.staff s ON s.id = b.staff_id AND s.tenant_id = b.tenant_id
 WHERE COALESCE(b.remaining_days, 0) > 0
ON CONFLICT (tenant_id, staff_id, intent_id) DO NOTHING;

-- ---------------------------------------------------------------------------
-- RLS: enabled on every new table; client roles are denied outright. All access
-- is through the NestJS API (service_role bypasses RLS) and no session may read
-- HR data directly, tenant-wide or otherwise.
-- ---------------------------------------------------------------------------
ALTER TABLE public.employment_term_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.employment_term_versions FROM anon, authenticated;
DROP POLICY IF EXISTS employment_term_versions_no_client_access ON public.employment_term_versions;
CREATE POLICY employment_term_versions_no_client_access ON public.employment_term_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.employment_notice_acknowledgements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.employment_notice_acknowledgements FROM anon, authenticated;
DROP POLICY IF EXISTS employment_notice_acknowledgements_no_client_access ON public.employment_notice_acknowledgements;
CREATE POLICY employment_notice_acknowledgements_no_client_access ON public.employment_notice_acknowledgements
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.work_schedule_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.work_schedule_versions FROM anon, authenticated;
DROP POLICY IF EXISTS work_schedule_versions_no_client_access ON public.work_schedule_versions;
CREATE POLICY work_schedule_versions_no_client_access ON public.work_schedule_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.capture_capabilities ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.capture_capabilities FROM anon, authenticated;
DROP POLICY IF EXISTS capture_capabilities_no_client_access ON public.capture_capabilities;
CREATE POLICY capture_capabilities_no_client_access ON public.capture_capabilities
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.time_observations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.time_observations FROM anon, authenticated;
DROP POLICY IF EXISTS time_observations_no_client_access ON public.time_observations;
CREATE POLICY time_observations_no_client_access ON public.time_observations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.timesheets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.timesheets FROM anon, authenticated;
DROP POLICY IF EXISTS timesheets_no_client_access ON public.timesheets;
CREATE POLICY timesheets_no_client_access ON public.timesheets
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.timesheet_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.timesheet_versions FROM anon, authenticated;
DROP POLICY IF EXISTS timesheet_versions_no_client_access ON public.timesheet_versions;
CREATE POLICY timesheet_versions_no_client_access ON public.timesheet_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.leave_policy_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.leave_policy_versions FROM anon, authenticated;
DROP POLICY IF EXISTS leave_policy_versions_no_client_access ON public.leave_policy_versions;
CREATE POLICY leave_policy_versions_no_client_access ON public.leave_policy_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.leave_request_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.leave_request_versions FROM anon, authenticated;
DROP POLICY IF EXISTS leave_request_versions_no_client_access ON public.leave_request_versions;
CREATE POLICY leave_request_versions_no_client_access ON public.leave_request_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.leave_decisions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.leave_decisions FROM anon, authenticated;
DROP POLICY IF EXISTS leave_decisions_no_client_access ON public.leave_decisions;
CREATE POLICY leave_decisions_no_client_access ON public.leave_decisions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.leave_balance_ledger ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.leave_balance_ledger FROM anon, authenticated;
DROP POLICY IF EXISTS leave_balance_ledger_no_client_access ON public.leave_balance_ledger;
CREATE POLICY leave_balance_ledger_no_client_access ON public.leave_balance_ledger
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.leave_evidence ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.leave_evidence FROM anon, authenticated;
DROP POLICY IF EXISTS leave_evidence_no_client_access ON public.leave_evidence;
CREATE POLICY leave_evidence_no_client_access ON public.leave_evidence
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.manual_emergency_leave_records ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.manual_emergency_leave_records FROM anon, authenticated;
DROP POLICY IF EXISTS manual_emergency_leave_records_no_client_access ON public.manual_emergency_leave_records;
CREATE POLICY manual_emergency_leave_records_no_client_access ON public.manual_emergency_leave_records
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.performance_criteria_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.performance_criteria_versions FROM anon, authenticated;
DROP POLICY IF EXISTS performance_criteria_versions_no_client_access ON public.performance_criteria_versions;
CREATE POLICY performance_criteria_versions_no_client_access ON public.performance_criteria_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.performance_assessments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.performance_assessments FROM anon, authenticated;
DROP POLICY IF EXISTS performance_assessments_no_client_access ON public.performance_assessments;
CREATE POLICY performance_assessments_no_client_access ON public.performance_assessments
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.performance_assessment_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.performance_assessment_versions FROM anon, authenticated;
DROP POLICY IF EXISTS performance_assessment_versions_no_client_access ON public.performance_assessment_versions;
CREATE POLICY performance_assessment_versions_no_client_access ON public.performance_assessment_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.performance_responses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.performance_responses FROM anon, authenticated;
DROP POLICY IF EXISTS performance_responses_no_client_access ON public.performance_responses;
CREATE POLICY performance_responses_no_client_access ON public.performance_responses
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.payroll_cohorts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.payroll_cohorts FROM anon, authenticated;
DROP POLICY IF EXISTS payroll_cohorts_no_client_access ON public.payroll_cohorts;
CREATE POLICY payroll_cohorts_no_client_access ON public.payroll_cohorts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.payroll_time_inputs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.payroll_time_inputs FROM anon, authenticated;
DROP POLICY IF EXISTS payroll_time_inputs_no_client_access ON public.payroll_time_inputs;
CREATE POLICY payroll_time_inputs_no_client_access ON public.payroll_time_inputs
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- ---------------------------------------------------------------------------
-- Legacy leave tables: the same lockdown. staff_leave_requests now holds the
-- free-text reason, the designated decider and the decided days, and
-- staff_leave_balances the legacy balances. Their policies (tenant_id =
-- get_user_tenant_id(), no role condition; 20260404000002) let ANY member of a
-- tenant read every request, reason included, and approve one by UPDATE through
-- the REST API, bypassing the NestJS authorization this feature depends on. No
-- client session needs either table (all access is through NestJS, service_role
-- bypasses RLS), so every existing policy is dropped by name lookup -- whatever
-- earlier migrations or environments named them -- and replaced by a deny.
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  p record;
BEGIN
  FOR p IN
    SELECT policyname, tablename
      FROM pg_catalog.pg_policies
     WHERE schemaname = 'public'
       AND tablename IN ('staff_leave_requests', 'staff_leave_balances')
  LOOP
    EXECUTE pg_catalog.format('DROP POLICY IF EXISTS %I ON public.%I', p.policyname, p.tablename);
  END LOOP;
END $$;

ALTER TABLE public.staff_leave_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.staff_leave_requests FROM anon, authenticated;
CREATE POLICY staff_leave_requests_no_client_access ON public.staff_leave_requests
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.staff_leave_balances ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.staff_leave_balances FROM anon, authenticated;
CREATE POLICY staff_leave_balances_no_client_access ON public.staff_leave_balances
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- ---------------------------------------------------------------------------
-- Kill switch. The server-evaluated admission flag is registered OFF: off means
-- absent (a byte-identical 404), and a tenant override can only exist for a
-- registered key (tenant_feature_overrides.feature_key references
-- feature_flags.key). Enabling is a deliberate per-tenant act, never a default.
-- ---------------------------------------------------------------------------
INSERT INTO public.feature_flags (key, name, description, is_enabled, default_enabled)
VALUES (
  'staff.hr.enabled',
  'Staff work, time and leave',
  'Admits the employment terms, schedule, time, timesheet, leave, assessment and payroll time input operations. Off means absent.',
  false,
  false
)
ON CONFLICT (key) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Rollback (manual; the expanded schema may also simply stay, per the rollout
-- plan "disable the flag, keep the schema"). The legacy leave tables keep their
-- data; this file changes staff_leave_requests (columns, trigger, indexes,
-- constraints) and replaces the policies of both legacy leave tables, all
-- undone or noted below.
--
--   DROP TABLE IF EXISTS public.payroll_time_inputs, public.payroll_cohorts, public.performance_responses,
--     public.performance_assessment_versions, public.performance_assessments,
--     public.performance_criteria_versions, public.manual_emergency_leave_records,
--     public.leave_evidence, public.leave_balance_ledger, public.leave_decisions,
--     public.leave_request_versions, public.leave_policy_versions,
--     public.timesheet_versions, public.timesheets, public.time_observations,
--     public.capture_capabilities, public.work_schedule_versions,
--     public.employment_notice_acknowledgements, public.employment_term_versions;
--   DROP TRIGGER IF EXISTS staff_leave_requests_defaults ON public.staff_leave_requests;
--   DROP INDEX IF EXISTS public.staff_leave_requests_tenant_intent_uq,
--     public.idx_staff_leave_requests_keyset;
--   ALTER TABLE public.staff_leave_requests
--     DROP CONSTRAINT IF EXISTS staff_leave_requests_status_chk,
--     DROP CONSTRAINT IF EXISTS staff_leave_requests_scope_fk,
--     DROP COLUMN IF EXISTS request_digest, DROP COLUMN IF EXISTS intent_id,
--     DROP COLUMN IF EXISTS designated_decider_user_id, DROP COLUMN IF EXISTS reason_category,
--     DROP COLUMN IF EXISTS decided_days, DROP COLUMN IF EXISTS requested_days,
--     DROP COLUMN IF EXISTS version, DROP COLUMN IF EXISTS organization_id;
--   DROP POLICY IF EXISTS staff_leave_requests_no_client_access ON public.staff_leave_requests;
--   DROP POLICY IF EXISTS staff_leave_balances_no_client_access ON public.staff_leave_balances;
--   (the REVOKE ALL ... FROM anon, authenticated this file applies to the two
--    legacy leave tables is NOT undone by dropping the policies. Restoring the
--    Supabase default table privileges is a deliberate act, and only together
--    with the role-gated policies -- see the lockdown note above:
--      GRANT ALL ON TABLE public.staff_leave_requests, public.staff_leave_balances
--        TO anon, authenticated;)
--   (the in-place UPDATE public.staff_leave_requests backfill writes only
--    organization_id, requested_days and decided_days, all three added by this
--    file, so dropping those columns above undoes it; no pre-existing column
--    value is changed.)
--   DROP INDEX IF EXISTS public.staff_leave_requests_scope_uq,
--     public.staff_leave_requests_tenant_id_id_uq,
--     public.staff_tenant_id_id_uq, public.staff_tenant_org_id_uq,
--     public.organizations_tenant_id_id_uq;
--   (run after the tables and staff_leave_requests_scope_fk above are gone: they
--    are the foreign-key targets of these indexes)
--   DROP EXTENSION IF EXISTS btree_gist;
--   (CREATE EXTENSION IF NOT EXISTS above does not say whether this file
--    created it. Run the DROP only if no other object uses it: check
--    pg_depend / other migrations first; a plain DROP without CASCADE fails
--    safe when something still depends on it.)
--   (the dropped tenant-wide policies are the ones in 20260404000002_close_rls_gaps.sql;
--    restore them only together with a role gate -- see the lockdown note above)
--   DELETE FROM public.feature_flags WHERE key = 'staff.hr.enabled';
--   (tenant_feature_overrides.feature_key references feature_flags.key ON DELETE
--    CASCADE (20260402000001_add_tenant_feature_overrides.sql), so tenant
--    overrides of this key are deleted with it and the DELETE cannot fail on them.)
--   DROP FUNCTION IF EXISTS public.wl_is_reference(text), public.wl_payroll_input_guard(),
--     public.wl_head_version_exists_guard(), public.wl_head_advance_guard(), public.wl_leave_request_defaults(),
--     public.wl_time_observation_guard(), public.wl_reconcile_once_guard(),
--     public.wl_leave_ledger_guard(), public.wl_schedule_version_guard(),
--     public.wl_closable_version_guard(), public.wl_forbid_mutation(),
--     public.wl_staff_current_leaf_guard();
-- ---------------------------------------------------------------------------
