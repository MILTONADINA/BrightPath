/**
 * Verbatim excerpts of the migrations the FR-038 booking specs run against, kept
 * inside backend/ because the canonical run mounts nothing else (INV-VERIFY-097).
 * academic-resource-version-ddl.repo-contract.test.ts fails when an excerpt
 * differs from its source.
 */
const TABLES = '20261110124353_timetable_versions_tables.sql';
const BOUNDARY = '20261110124411_31_academic_version_intents.sql';
const GUARD = '20261110121000_academic_version_boundaries.sql';

export const BASE_DDL: ReadonlyArray<{ source: string; sql: string }> = [
  {
    source: TABLES,
    sql: String.raw`ALTER TABLE public.facilities
  ADD COLUMN IF NOT EXISTS organization_id uuid REFERENCES public.organizations(id) ON DELETE SET NULL;`,
  },
  {
    source: TABLES,
    sql: String.raw`CREATE TABLE IF NOT EXISTS public.timetable_policy_versions (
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
);`,
  },
  {
    source: TABLES,
    sql: String.raw`CREATE TABLE IF NOT EXISTS public.timetable_versions (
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
);`,
  },
  {
    source: TABLES,
    sql: String.raw`CREATE TABLE IF NOT EXISTS public.timetable_withdrawals (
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
);`,
  },
  {
    source: TABLES,
    sql: String.raw`CREATE TABLE IF NOT EXISTS public.timetable_reservations (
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
);`,
  },
  {
    source: BOUNDARY,
    sql: String.raw`CREATE TABLE IF NOT EXISTS public.academic_resource_versions (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id      uuid NOT NULL,
  resource_key         uuid NOT NULL,
  version_no           integer NOT NULL CHECK (version_no >= 1),
  name                 varchar(120) NOT NULL CHECK (btrim(name) <> ''),
  resource_kind        text NOT NULL CHECK (resource_kind ~ '^[a-z0-9_]{1,40}$'),
  capacity             integer NOT NULL CHECK (capacity BETWEEN 1 AND 10000),
  effective_from       date NOT NULL,
  availability         jsonb NOT NULL CHECK (jsonb_typeof(availability) = 'array'),
  accessibility        text[] NOT NULL DEFAULT '{}',
  safety_assertions    jsonb NOT NULL CHECK (jsonb_typeof(safety_assertions) = 'array'),
  evidence_provenance  varchar(500) NOT NULL CHECK (btrim(evidence_provenance) <> ''),
  status               text NOT NULL CHECK (status IN ('published', 'superseded')),
  published_by         uuid NOT NULL,
  published_at         timestamptz NOT NULL DEFAULT now(),
  intent_id            uuid NOT NULL,
  intent_digest        text NOT NULL CHECK (intent_digest ~ '^[0-9a-f]{64}$'),
  CONSTRAINT academic_resource_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT academic_resource_versions_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT academic_resource_version_no_key
    UNIQUE (tenant_id, organization_id, resource_key, version_no),
  CONSTRAINT academic_resource_versions_intent_key
    UNIQUE (tenant_id, organization_id, intent_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_academic_resource_one_published
  ON public.academic_resource_versions (tenant_id, organization_id, resource_key)
  WHERE status = 'published';

ALTER TABLE public.academic_resource_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS academic_resource_versions_deny_direct ON public.academic_resource_versions;
CREATE POLICY academic_resource_versions_deny_direct ON public.academic_resource_versions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.academic_resource_versions FROM anon, authenticated;`,
  },
  {
    source: GUARD,
    sql: String.raw`CREATE OR REPLACE FUNCTION public.bp_academic_version_guard()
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
$$;`,
  },
  {
    source: BOUNDARY,
    sql: String.raw`CREATE TRIGGER academic_resource_versions_guard
  BEFORE UPDATE OR DELETE ON public.academic_resource_versions
  FOR EACH ROW EXECUTE FUNCTION public.bp_academic_version_guard();`,
  },
];

/** The whole transaction of the facility link migration. */
export const LINK_DDL = {
  source: '20261223070000_academic_resource_facility_link.sql',
  sql: String.raw`BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS uq_facilities_tenant_id
  ON public.facilities (tenant_id, id);

ALTER TABLE public.academic_resource_versions
  ADD COLUMN IF NOT EXISTS facility_id uuid;

ALTER TABLE public.academic_resource_versions
  ADD CONSTRAINT academic_resource_versions_facility_fk
  FOREIGN KEY (tenant_id, facility_id)
  REFERENCES public.facilities (tenant_id, id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_academic_resource_versions_facility
  ON public.academic_resource_versions (tenant_id, organization_id, facility_id);

COMMIT;`,
};
