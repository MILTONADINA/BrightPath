-- BPA-DOMAIN-PERSISTENCE (feature 14): tenant provisioning intents, tenant
-- lifecycle transitions, tenant configuration versions, enrolment exits,
-- membership end events and release labels (Data Model Requirements).
--
-- Scope classes (STRUCT-CLOSED-CLASS; FR-014):
--   tenant_provisioning_intents   PROVISIONING   owner: platform operations; server-derived scope, operator-only
--   tenant_lifecycle_transitions  CONTROL_PLANE  owner: platform operations; operator-only, no tenant route
--   release_labels                CONTROL_PLANE  owner: release tooling; release-tooling write only
--   tenant_config_versions        SCHOOL         tenant_id + leaf organization_id
--   enrolment_exits               SCHOOL         tenant_id + leaf organization_id
--   membership_end_events         SCHOOL         tenant_id + leaf organization_id
--
-- Every table enables RLS with a static deny-direct policy (USING and WITH CHECK)
-- for anon and authenticated: the NestJS backend is the only writer.
-- History tables are append-only (UPDATE/DELETE/TRUNCATE refused by trigger).
--
-- Restore path: every table is new and additive. Forward recovery is a new
-- migration; the down path drops the six tables and three functions in reverse
-- order (no existing table or column is altered, so no data is lost by reverting).
BEGIN;

CREATE OR REPLACE FUNCTION public.bp_domain_persistence_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'domain_persistence.append_only' USING ERRCODE = 'check_violation';
END;
$$;

-- ---------------------------------------------------------------------------
-- tenant_provisioning_intents (PROVISIONING)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tenant_provisioning_intents (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  intent_id              uuid NOT NULL,
  provider_subject_hash  varchar(64) NOT NULL,
  request_digest         varchar(64) NOT NULL,
  topology               text NOT NULL CHECK (topology IN ('STANDALONE', 'GROUP')),
  state                  text NOT NULL DEFAULT 'PENDING'
                           CHECK (state IN ('PENDING', 'COMMITTED', 'ABANDONED', 'FAILED')),
  tenant_id              uuid REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_ids       uuid[] NOT NULL DEFAULT '{}',
  entitlement_state      text NOT NULL DEFAULT 'PENDING' CHECK (entitlement_state IN ('PENDING')),
  failure_code           text,
  recovery_owner         text NOT NULL,
  operator_id            uuid NOT NULL,
  expires_at             timestamptz NOT NULL,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tenant_provisioning_intents_intent_key UNIQUE (intent_id),
  CONSTRAINT tenant_provisioning_intents_subject_intent_key UNIQUE (provider_subject_hash, intent_id),
  CONSTRAINT tenant_provisioning_committed_has_tenant CHECK (
    state <> 'COMMITTED' OR tenant_id IS NOT NULL
  )
);

-- One live provisioning per verified subject: a second intent for the same
-- subject cannot create a second tenant or owner.
CREATE UNIQUE INDEX IF NOT EXISTS uq_tenant_provisioning_live_subject
  ON public.tenant_provisioning_intents (provider_subject_hash)
  WHERE state IN ('PENDING', 'COMMITTED');
CREATE INDEX IF NOT EXISTS idx_tenant_provisioning_tenant
  ON public.tenant_provisioning_intents (tenant_id);

ALTER TABLE public.tenant_provisioning_intents ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- tenant_lifecycle_transitions (CONTROL_PLANE), append-only
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tenant_lifecycle_transitions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  version         integer NOT NULL CHECK (version >= 1),
  from_state      text CHECK (from_state IN ('PENDING', 'ACTIVE', 'RESTRICTED', 'SUSPENDED', 'CANCELED', 'ARCHIVED')),
  to_state        text NOT NULL CHECK (to_state IN ('PENDING', 'ACTIVE', 'RESTRICTED', 'SUSPENDED', 'CANCELED', 'ARCHIVED')),
  actor_id        uuid NOT NULL,
  reason          text NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 500),
  effective_at    timestamptz NOT NULL,
  intent_id       uuid NOT NULL,
  request_digest  varchar(64) NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  -- FR-011: ACTIVE -> ARCHIVED is a forbidden edge; no self-edge.
  CONSTRAINT tenant_lifecycle_allowed_edge CHECK (
    (from_state IS DISTINCT FROM to_state)
    AND NOT (from_state = 'ACTIVE' AND to_state = 'ARCHIVED')
  ),
  CONSTRAINT tenant_lifecycle_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT tenant_lifecycle_version_key UNIQUE (tenant_id, version)
);

DROP TRIGGER IF EXISTS tenant_lifecycle_transitions_append_only ON public.tenant_lifecycle_transitions;
CREATE TRIGGER tenant_lifecycle_transitions_append_only
  BEFORE UPDATE OR DELETE ON public.tenant_lifecycle_transitions
  FOR EACH ROW EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();
DROP TRIGGER IF EXISTS tenant_lifecycle_transitions_no_truncate ON public.tenant_lifecycle_transitions;
CREATE TRIGGER tenant_lifecycle_transitions_no_truncate
  BEFORE TRUNCATE ON public.tenant_lifecycle_transitions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();

ALTER TABLE public.tenant_lifecycle_transitions ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- tenant_config_versions (SCHOOL), append-only versions
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tenant_config_versions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL,
  key              varchar(100) NOT NULL,
  -- Validated, versioned JSON extension (FR-008): the value is checked by the
  -- registry validator for its key and schema_version before it is written.
  value            jsonb NOT NULL,
  schema_version   integer NOT NULL CHECK (schema_version >= 1),
  version          integer NOT NULL CHECK (version >= 1),
  effective_from   date NOT NULL,
  intent_id        uuid NOT NULL,
  request_digest   varchar(64) NOT NULL,
  created_by       uuid NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tenant_config_versions_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT tenant_config_versions_version_key UNIQUE (tenant_id, organization_id, key, version),
  CONSTRAINT tenant_config_versions_intent_key UNIQUE (tenant_id, intent_id)
);
CREATE INDEX IF NOT EXISTS idx_tenant_config_versions_lookup
  ON public.tenant_config_versions (tenant_id, organization_id, key, effective_from DESC);

DROP TRIGGER IF EXISTS tenant_config_versions_append_only ON public.tenant_config_versions;
CREATE TRIGGER tenant_config_versions_append_only
  BEFORE UPDATE OR DELETE ON public.tenant_config_versions
  FOR EACH ROW EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();

ALTER TABLE public.tenant_config_versions ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- enrolment_exits (SCHOOL), append-only
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.enrolment_exits (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL,
  enrolment_id     uuid NOT NULL REFERENCES public.student_enrollments(id) ON DELETE RESTRICT,
  student_id       uuid NOT NULL,
  effective_at     timestamptz NOT NULL,
  reason_code      text NOT NULL CHECK (reason_code IN ('VOLUNTARY')),
  reason_text      text CHECK (reason_text IS NULL OR char_length(reason_text) <= 500),
  intent_id        uuid NOT NULL,
  request_digest   varchar(64) NOT NULL,
  actor_id         uuid NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT enrolment_exits_student_fk FOREIGN KEY (tenant_id, organization_id, student_id)
    REFERENCES public.students (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT enrolment_exits_enrolment_key UNIQUE (enrolment_id),
  CONSTRAINT enrolment_exits_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT enrolment_exits_scope_key UNIQUE (tenant_id, organization_id, id)
);
CREATE INDEX IF NOT EXISTS idx_enrolment_exits_scope_student
  ON public.enrolment_exits (tenant_id, organization_id, student_id);

DROP TRIGGER IF EXISTS enrolment_exits_append_only ON public.enrolment_exits;
CREATE TRIGGER enrolment_exits_append_only
  BEFORE UPDATE OR DELETE ON public.enrolment_exits
  FOR EACH ROW EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();

ALTER TABLE public.enrolment_exits ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- membership_end_events (SCHOOL), append-only
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.membership_end_events (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL,
  exit_id          uuid NOT NULL,
  membership_kind  text NOT NULL CHECK (membership_kind IN ('enrolment', 'bed', 'transport')),
  membership_id    uuid NOT NULL,
  ended_at         timestamptz NOT NULL,
  reason_code      text NOT NULL CHECK (reason_code IN ('VOLUNTARY')),
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT membership_end_events_exit_fk FOREIGN KEY (tenant_id, organization_id, exit_id)
    REFERENCES public.enrolment_exits (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT membership_end_events_key UNIQUE (exit_id, membership_kind, membership_id)
);
CREATE INDEX IF NOT EXISTS idx_membership_end_events_scope_exit
  ON public.membership_end_events (tenant_id, organization_id, exit_id);

DROP TRIGGER IF EXISTS membership_end_events_append_only ON public.membership_end_events;
CREATE TRIGGER membership_end_events_append_only
  BEFORE UPDATE OR DELETE ON public.membership_end_events
  FOR EACH ROW EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();

ALTER TABLE public.membership_end_events ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- release_labels (CONTROL_PLANE build metadata), append-only
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.release_labels (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  artifact_ref       text NOT NULL,
  claim              text NOT NULL CHECK (claim IN ('LOCAL_GREEN', 'RELEASE_READY', 'PRODUCTION_COMPLETE')),
  required_receipts  text[] NOT NULL DEFAULT ARRAY['signing', 'domain', 'provider', 'legal', 'activation'],
  present_receipts   text[] NOT NULL DEFAULT '{}',
  created_at         timestamptz NOT NULL DEFAULT now(),
  -- FR-009: a release-ready or production-complete claim requires every receipt.
  CONSTRAINT release_labels_receipts_required CHECK (
    claim = 'LOCAL_GREEN'
    OR present_receipts @> ARRAY['signing', 'domain', 'provider', 'legal', 'activation']
  )
);
CREATE INDEX IF NOT EXISTS idx_release_labels_artifact
  ON public.release_labels (artifact_ref, created_at DESC);

DROP TRIGGER IF EXISTS release_labels_append_only ON public.release_labels;
CREATE TRIGGER release_labels_append_only
  BEFORE UPDATE OR DELETE ON public.release_labels
  FOR EACH ROW EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();

ALTER TABLE public.release_labels ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- Deny-direct policies (static; one per table)
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS tenant_provisioning_intents_deny_direct ON public.tenant_provisioning_intents;
CREATE POLICY tenant_provisioning_intents_deny_direct ON public.tenant_provisioning_intents
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS tenant_lifecycle_transitions_deny_direct ON public.tenant_lifecycle_transitions;
CREATE POLICY tenant_lifecycle_transitions_deny_direct ON public.tenant_lifecycle_transitions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS tenant_config_versions_deny_direct ON public.tenant_config_versions;
CREATE POLICY tenant_config_versions_deny_direct ON public.tenant_config_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS enrolment_exits_deny_direct ON public.enrolment_exits;
CREATE POLICY enrolment_exits_deny_direct ON public.enrolment_exits
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS membership_end_events_deny_direct ON public.membership_end_events;
CREATE POLICY membership_end_events_deny_direct ON public.membership_end_events
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS release_labels_deny_direct ON public.release_labels;
CREATE POLICY release_labels_deny_direct ON public.release_labels
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
