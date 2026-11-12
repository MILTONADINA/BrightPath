-- Feature 89 (BP-BLUEPRINT-0514/0515/0516-001, BP-TIMETABLE-DRAFT/PUBLISH/VIEW/WITHDRAW-001).
-- Versioned timetable model: a school-local draft is a separate row from the published
-- version it may later produce; publication reserves rooms, staff and cohorts in one
-- atomic step behind a database exclusion constraint; withdrawal and supersession are
-- immutable facts. Expand-only: the legacy timetables / timetable_entries tables are
-- untouched. Reversible by dropping the tables below (no existing data depends on them).
-- Every table is tenant + leaf-school scoped (ADR-006); RLS is on and direct client
-- roles are denied (the NestJS backend is the only reader/writer).
BEGIN;

CREATE EXTENSION IF NOT EXISTS btree_gist;

-- Rooms and resources are facilities. A facility with no school is never usable by a
-- timetable (a NULL school is not a wildcard), so a cross-school room is refused.
ALTER TABLE public.facilities
  ADD COLUMN IF NOT EXISTS organization_id uuid REFERENCES public.organizations(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_facilities_organization
  ON public.facilities (tenant_id, organization_id);

-- Append-only guard shared by the policy and fact tables.
CREATE OR REPLACE FUNCTION public.timetable_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'timetable.append_only' USING ERRCODE = 'check_violation';
END;
$$;

-- LB-07: the school supplies every scheduling value; there is no default row. The
-- slot ceilings are the provisional LB-33 planning values (2,000 / 500), recorded
-- as policy and never above them.
CREATE TABLE IF NOT EXISTS public.timetable_policy_versions (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id        uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  version_no             integer NOT NULL CHECK (version_no >= 1),
  allocation_model       text NOT NULL CHECK (allocation_model IN ('personal_registration', 'fixed_cohort')),
  collision_rule         text NOT NULL CHECK (collision_rule IN ('reject', 'exception_allowed')),
  margin_before_min      integer NOT NULL CHECK (margin_before_min BETWEEN 0 AND 240),
  margin_after_min       integer NOT NULL CHECK (margin_after_min BETWEEN 0 AND 240),
  notice_minutes         integer NOT NULL CHECK (notice_minutes BETWEEN 0 AND 43200),
  custody_minutes        integer NOT NULL CHECK (custody_minutes BETWEEN 1 AND 525600),
  accommodation_version  integer NOT NULL CHECK (accommodation_version >= 1),
  max_slots_per_version  integer NOT NULL CHECK (max_slots_per_version BETWEEN 1 AND 2000),
  max_slots_per_request  integer NOT NULL CHECK (max_slots_per_request BETWEEN 1 AND 500),
  intent_id              uuid NOT NULL,
  created_by             uuid NOT NULL,
  created_at             timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT timetable_policy_versions_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT timetable_policy_versions_no_key UNIQUE (tenant_id, organization_id, version_no),
  CONSTRAINT timetable_policy_versions_intent_key UNIQUE (tenant_id, intent_id)
);

ALTER TABLE public.timetable_policy_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY timetable_policy_versions_deny_direct ON public.timetable_policy_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE TRIGGER timetable_policy_versions_append_only
  BEFORE UPDATE OR DELETE ON public.timetable_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.timetable_append_only_guard();

CREATE TRIGGER timetable_policy_versions_no_truncate
  BEFORE TRUNCATE ON public.timetable_policy_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.timetable_append_only_guard();

-- A draft (state draft|validated) and a published version (published|superseded|
-- withdrawn) are different rows: publishing copies the validated draft, so a
-- withdrawal never takes the draft away and editing a draft never alters what is shown.
CREATE TABLE IF NOT EXISTS public.timetable_versions (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id    uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  period_id          uuid NOT NULL REFERENCES public.terms(id) ON DELETE RESTRICT,
  version_no         integer CHECK (version_no >= 1),
  state              text NOT NULL CHECK (state IN ('draft', 'validated', 'published', 'superseded', 'withdrawn')),
  name               varchar(255) NOT NULL CHECK (btrim(name) <> ''),
  school_timezone    text NOT NULL CHECK (btrim(school_timezone) <> ''),
  policy_version_id  uuid NOT NULL,
  policy_versions    jsonb NOT NULL DEFAULT '{}'::jsonb,
  validation_report  jsonb,
  validated_at       timestamptz,
  validated_by       uuid,
  revision           integer NOT NULL DEFAULT 1 CHECK (revision >= 1),
  base_version       integer NOT NULL DEFAULT 0 CHECK (base_version >= 0),
  source_draft_id    uuid,
  supersedes         uuid,
  slot_count         integer NOT NULL DEFAULT 0 CHECK (slot_count BETWEEN 0 AND 2000),
  draft_intent_id    uuid,
  publish_intent_id  uuid,
  published_at       timestamptz,
  published_by       uuid,
  withdrawn_at       timestamptz,
  created_by         uuid NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT timetable_versions_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT timetable_versions_policy_fk FOREIGN KEY (tenant_id, organization_id, policy_version_id)
    REFERENCES public.timetable_policy_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT timetable_versions_supersedes_fk FOREIGN KEY (tenant_id, organization_id, supersedes)
    REFERENCES public.timetable_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT timetable_versions_source_fk FOREIGN KEY (tenant_id, organization_id, source_draft_id)
    REFERENCES public.timetable_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT timetable_versions_kind_check CHECK (
    (state IN ('draft', 'validated') AND version_no IS NULL AND source_draft_id IS NULL
       AND published_at IS NULL AND publish_intent_id IS NULL)
    OR
    (state IN ('published', 'superseded', 'withdrawn') AND version_no IS NOT NULL
       AND source_draft_id IS NOT NULL AND published_at IS NOT NULL
       AND published_by IS NOT NULL AND publish_intent_id IS NOT NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_timetable_versions_number
  ON public.timetable_versions (tenant_id, organization_id, period_id, version_no)
  WHERE version_no IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_timetable_versions_draft_intent
  ON public.timetable_versions (tenant_id, draft_intent_id)
  WHERE draft_intent_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_timetable_versions_publish_intent
  ON public.timetable_versions (tenant_id, publish_intent_id)
  WHERE publish_intent_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_timetable_versions_school_period
  ON public.timetable_versions (tenant_id, organization_id, period_id, state);

ALTER TABLE public.timetable_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY timetable_versions_deny_direct ON public.timetable_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- A published version is immutable: the only change allowed is published ->
-- superseded | withdrawn (with withdrawn_at). Nothing else may change and a version
-- row that was ever published is never deleted.
CREATE OR REPLACE FUNCTION public.timetable_versions_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.state IN ('published', 'superseded', 'withdrawn') THEN
      RAISE EXCEPTION 'timetable.version_immutable' USING ERRCODE = 'check_violation';
    END IF;
    RETURN OLD;
  END IF;
  IF OLD.state IN ('published', 'superseded', 'withdrawn') THEN
    IF NOT (OLD.state = 'published' AND NEW.state IN ('superseded', 'withdrawn')) THEN
      RAISE EXCEPTION 'timetable.version_immutable' USING ERRCODE = 'check_violation';
    END IF;
    IF NEW.version_no IS DISTINCT FROM OLD.version_no
       OR NEW.period_id IS DISTINCT FROM OLD.period_id
       OR NEW.name IS DISTINCT FROM OLD.name
       OR NEW.school_timezone IS DISTINCT FROM OLD.school_timezone
       OR NEW.policy_version_id IS DISTINCT FROM OLD.policy_version_id
       OR NEW.policy_versions IS DISTINCT FROM OLD.policy_versions
       OR NEW.validation_report IS DISTINCT FROM OLD.validation_report
       OR NEW.source_draft_id IS DISTINCT FROM OLD.source_draft_id
       OR NEW.supersedes IS DISTINCT FROM OLD.supersedes
       OR NEW.slot_count IS DISTINCT FROM OLD.slot_count
       OR NEW.published_at IS DISTINCT FROM OLD.published_at
       OR NEW.published_by IS DISTINCT FROM OLD.published_by
       OR NEW.publish_intent_id IS DISTINCT FROM OLD.publish_intent_id
       OR NEW.revision IS DISTINCT FROM OLD.revision THEN
      RAISE EXCEPTION 'timetable.version_immutable' USING ERRCODE = 'check_violation';
    END IF;
  ELSIF NEW.state IN ('published', 'superseded', 'withdrawn') THEN
    RAISE EXCEPTION 'timetable.version_immutable' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER timetable_versions_guard
  BEFORE UPDATE OR DELETE ON public.timetable_versions
  FOR EACH ROW EXECUTE FUNCTION public.timetable_versions_guard();

CREATE TRIGGER timetable_versions_no_truncate
  BEFORE TRUNCATE ON public.timetable_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.timetable_append_only_guard();

-- School-local slots. No clock value has a default; the date range plus weekday define
-- the concrete dates and the UTC instants are computed per date from the school
-- timezone, never stored as a fixed offset.
CREATE TABLE IF NOT EXISTS public.timetable_version_slots (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id    uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  version_id         uuid NOT NULL,
  slot_no            integer NOT NULL CHECK (slot_no BETWEEN 1 AND 2000),
  class_section_id   uuid NOT NULL,
  subject_id         uuid NOT NULL,
  offering_version_id uuid,
  local_day          smallint NOT NULL CHECK (local_day BETWEEN 1 AND 7),
  local_start        time NOT NULL,
  local_end          time NOT NULL,
  local_date_from    date NOT NULL,
  local_date_to      date NOT NULL,
  room_id            uuid,
  staff_ids          uuid[] NOT NULL DEFAULT '{}'::uuid[] CHECK (cardinality(staff_ids) <= 20),
  cohort_ids         uuid[] NOT NULL DEFAULT '{}'::uuid[] CHECK (cardinality(cohort_ids) <= 50),
  resource_ids       uuid[] NOT NULL DEFAULT '{}'::uuid[] CHECK (cardinality(resource_ids) <= 20),
  margin_before_min  integer NOT NULL DEFAULT 0 CHECK (margin_before_min BETWEEN 0 AND 240),
  margin_after_min   integer NOT NULL DEFAULT 0 CHECK (margin_after_min BETWEEN 0 AND 240),
  CONSTRAINT timetable_version_slots_version_fk FOREIGN KEY (tenant_id, organization_id, version_id)
    REFERENCES public.timetable_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT timetable_version_slots_number_key UNIQUE (version_id, slot_no),
  CONSTRAINT timetable_version_slots_dates_check CHECK (
    local_date_to >= local_date_from AND local_date_to - local_date_from <= 400),
  CONSTRAINT timetable_version_slots_cohort_check CHECK (class_section_id = ANY (cohort_ids))
);

CREATE INDEX IF NOT EXISTS idx_timetable_version_slots_version
  ON public.timetable_version_slots (tenant_id, organization_id, version_id, slot_no);

ALTER TABLE public.timetable_version_slots ENABLE ROW LEVEL SECURITY;

CREATE POLICY timetable_version_slots_deny_direct ON public.timetable_version_slots
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- Slots are immutable once their version leaves draft. The one exception is the copy
-- written by publication itself, in the same transaction that stamps published_at.
CREATE OR REPLACE FUNCTION public.timetable_version_slots_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_state text;
  v_published_at timestamptz;
  v_version_id uuid := CASE WHEN TG_OP = 'INSERT' THEN NEW.version_id ELSE OLD.version_id END;
BEGIN
  SELECT state, published_at INTO v_state, v_published_at
    FROM public.timetable_versions WHERE id = v_version_id;
  IF v_state = 'draft' THEN
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
  END IF;
  IF TG_OP = 'INSERT' AND v_state = 'published' AND v_published_at = now() THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'timetable.slots_immutable' USING ERRCODE = 'check_violation';
END;
$$;

CREATE TRIGGER timetable_version_slots_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public.timetable_version_slots
  FOR EACH ROW EXECUTE FUNCTION public.timetable_version_slots_guard();

CREATE TRIGGER timetable_version_slots_no_truncate
  BEFORE TRUNCATE ON public.timetable_version_slots
  FOR EACH STATEMENT EXECUTE FUNCTION public.timetable_append_only_guard();

-- One row per school + period: the version learners and staff see. NULL after a
-- withdrawal with no successor. pointer_version is the compare-and-set counter.
CREATE TABLE IF NOT EXISTS public.timetable_publication_pointer (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id  uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  period_id        uuid NOT NULL REFERENCES public.terms(id) ON DELETE RESTRICT,
  version_id       uuid,
  pointer_version  integer NOT NULL DEFAULT 0 CHECK (pointer_version >= 0),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT timetable_publication_pointer_school_period_key UNIQUE (tenant_id, organization_id, period_id),
  CONSTRAINT timetable_publication_pointer_version_fk FOREIGN KEY (tenant_id, organization_id, version_id)
    REFERENCES public.timetable_versions (tenant_id, organization_id, id) ON DELETE RESTRICT
);

ALTER TABLE public.timetable_publication_pointer ENABLE ROW LEVEL SECURITY;

CREATE POLICY timetable_publication_pointer_deny_direct ON public.timetable_publication_pointer
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- Immutable facts: a withdrawal or supersession is recorded once and never changed.
CREATE TABLE IF NOT EXISTS public.timetable_withdrawals (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id       uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  version_id            uuid NOT NULL,
  kind                  text NOT NULL CHECK (kind IN ('withdraw', 'supersede')),
  successor_version_id  uuid,
  effective_at          timestamptz NOT NULL,
  notice_message        text CHECK (notice_message IS NULL OR char_length(notice_message) <= 500),
  reason                text NOT NULL CHECK (btrim(reason) <> '' AND char_length(reason) <= 500),
  actor_id              uuid NOT NULL,
  intent_id             uuid NOT NULL,
  created_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT timetable_withdrawals_version_fk FOREIGN KEY (tenant_id, organization_id, version_id)
    REFERENCES public.timetable_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT timetable_withdrawals_successor_fk FOREIGN KEY (tenant_id, organization_id, successor_version_id)
    REFERENCES public.timetable_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT timetable_withdrawals_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT timetable_withdrawals_successor_check CHECK (
    (kind = 'supersede' AND successor_version_id IS NOT NULL)
    OR (kind = 'withdraw' AND successor_version_id IS NULL))
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_timetable_withdrawals_one_per_version
  ON public.timetable_withdrawals (version_id, kind);

ALTER TABLE public.timetable_withdrawals ENABLE ROW LEVEL SECURITY;

CREATE POLICY timetable_withdrawals_deny_direct ON public.timetable_withdrawals
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE TRIGGER timetable_withdrawals_append_only
  BEFORE UPDATE OR DELETE ON public.timetable_withdrawals
  FOR EACH ROW EXECUTE FUNCTION public.timetable_append_only_guard();

CREATE TRIGGER timetable_withdrawals_no_truncate
  BEFORE TRUNCATE ON public.timetable_withdrawals
  FOR EACH STATEMENT EXECUTE FUNCTION public.timetable_append_only_guard();

-- Claims on rooms, staff, cohorts and resources for the concrete school-local
-- intervals (margins applied) of a published version. The exclusion constraint is the
-- authority: two concurrent publishers cannot both commit an overlapping claim.
-- Released claims keep their row (released_at, released_by_fact_id).
CREATE TABLE IF NOT EXISTS public.timetable_reservations (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id       uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  version_id            uuid NOT NULL,
  slot_no               integer NOT NULL,
  resource_kind         text NOT NULL CHECK (resource_kind IN ('room', 'staff', 'cohort', 'resource')),
  resource_id           uuid NOT NULL,
  during                tstzrange NOT NULL CHECK (NOT isempty(during)),
  released_at           timestamptz,
  released_by_fact_id   uuid REFERENCES public.timetable_withdrawals(id) ON DELETE RESTRICT,
  created_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT timetable_reservations_version_fk FOREIGN KEY (tenant_id, organization_id, version_id)
    REFERENCES public.timetable_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT timetable_reservations_release_check CHECK (
    (released_at IS NULL) = (released_by_fact_id IS NULL)),
  CONSTRAINT timetable_reservations_no_overlap EXCLUDE USING gist (
    tenant_id WITH =, resource_kind WITH =, resource_id WITH =, during WITH &&
  ) WHERE (released_at IS NULL)
);

CREATE INDEX IF NOT EXISTS idx_timetable_reservations_version
  ON public.timetable_reservations (tenant_id, organization_id, version_id);

ALTER TABLE public.timetable_reservations ENABLE ROW LEVEL SECURITY;

CREATE POLICY timetable_reservations_deny_direct ON public.timetable_reservations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE OR REPLACE FUNCTION public.timetable_reservations_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'UPDATE'
     AND OLD.released_at IS NULL
     AND NEW.released_at IS NOT NULL
     AND NEW.released_by_fact_id IS NOT NULL
     AND NEW.tenant_id = OLD.tenant_id
     AND NEW.organization_id = OLD.organization_id
     AND NEW.version_id = OLD.version_id
     AND NEW.slot_no = OLD.slot_no
     AND NEW.resource_kind = OLD.resource_kind
     AND NEW.resource_id = OLD.resource_id
     AND NEW.during = OLD.during THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'timetable.reservation_immutable' USING ERRCODE = 'check_violation';
END;
$$;

CREATE TRIGGER timetable_reservations_guard
  BEFORE UPDATE OR DELETE ON public.timetable_reservations
  FOR EACH ROW EXECUTE FUNCTION public.timetable_reservations_guard();

CREATE TRIGGER timetable_reservations_no_truncate
  BEFORE TRUNCATE ON public.timetable_reservations
  FOR EACH STATEMENT EXECUTE FUNCTION public.timetable_append_only_guard();

-- A reasoned approval of one cohort overlap between two slots of a draft. It binds the
-- policy version it was drafted under: when the policy changes the exception is stale
-- and publication is refused (TIMETABLE.POLICY_STALE).
CREATE TABLE IF NOT EXISTS public.timetable_clash_exceptions (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id        uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  version_id             uuid NOT NULL,
  slot_no_a              integer NOT NULL,
  slot_no_b              integer NOT NULL,
  resource_kind          text NOT NULL CHECK (resource_kind = 'cohort'),
  resource_id            uuid NOT NULL,
  reviewer_id            uuid NOT NULL,
  reason                 text NOT NULL CHECK (btrim(reason) <> '' AND char_length(reason) <= 500),
  offering_versions      jsonb NOT NULL,
  policy_version_id      uuid NOT NULL,
  accommodation_version  integer NOT NULL CHECK (accommodation_version >= 1),
  expires_at             timestamptz NOT NULL,
  intent_id              uuid NOT NULL,
  created_at             timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT timetable_clash_exceptions_version_fk FOREIGN KEY (tenant_id, organization_id, version_id)
    REFERENCES public.timetable_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT timetable_clash_exceptions_policy_fk FOREIGN KEY (tenant_id, organization_id, policy_version_id)
    REFERENCES public.timetable_policy_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT timetable_clash_exceptions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT timetable_clash_exceptions_order_check CHECK (slot_no_a < slot_no_b)
);

CREATE INDEX IF NOT EXISTS idx_timetable_clash_exceptions_version
  ON public.timetable_clash_exceptions (tenant_id, organization_id, version_id);

ALTER TABLE public.timetable_clash_exceptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY timetable_clash_exceptions_deny_direct ON public.timetable_clash_exceptions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE TRIGGER timetable_clash_exceptions_append_only
  BEFORE UPDATE OR DELETE ON public.timetable_clash_exceptions
  FOR EACH ROW EXECUTE FUNCTION public.timetable_append_only_guard();

CREATE TRIGGER timetable_clash_exceptions_no_truncate
  BEFORE TRUNCATE ON public.timetable_clash_exceptions
  FOR EACH STATEMENT EXECUTE FUNCTION public.timetable_append_only_guard();

-- Per-recipient delivery state of a published version. A notification is never
-- publication proof: this table is written after (and independently of) the commit.
CREATE TABLE IF NOT EXISTS public.timetable_deliveries (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id     uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  version_id          uuid NOT NULL,
  recipient_id        uuid NOT NULL,
  state               text NOT NULL DEFAULT 'queued' CHECK (state IN ('queued', 'sent', 'failed', 'acknowledged')),
  attempt_count       integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  last_failure_code   text,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT timetable_deliveries_version_fk FOREIGN KEY (tenant_id, organization_id, version_id)
    REFERENCES public.timetable_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT timetable_deliveries_recipient_key UNIQUE (version_id, recipient_id)
);

ALTER TABLE public.timetable_deliveries ENABLE ROW LEVEL SECURITY;

CREATE POLICY timetable_deliveries_deny_direct ON public.timetable_deliveries
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
