-- Feature 08 cohort-profile evidence, operational signals and release trust
-- (features/feature-08-cohort-profiles.md FR-001..FR-009).
-- Closed catalogue class CONTROL_PLANE: platform scope, server-derived, reached
-- only by the NestJS backend (service_role); no tenant or anon client grant.
-- cohort_members is the one tenant-keyed table (tenant_id NOT NULL). Evidence,
-- inventories, manifests, transitions and audit facts are append-only.
-- Additive only; RLS enabled with an explicit deny-direct policy per table.

CREATE OR REPLACE FUNCTION public.cohort_profiles_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'feature-08 control-plane records are append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

CREATE TABLE IF NOT EXISTS public.profile_cells (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_key varchar(64) NOT NULL,
  profile_version integer NOT NULL CHECK (profile_version > 0),
  dimension varchar(32) NOT NULL CHECK (dimension IN ('country', 'institution', 'locale', 'device', 'identity', 'provider', 'journey', 'data_owner')),
  subject varchar(64) NOT NULL,
  label varchar(128) NOT NULL,
  status varchar(16) NOT NULL CHECK (status IN ('EVIDENCED', 'UNAVAILABLE', 'PLANNED')),
  evidence_ref varchar(256),
  owner varchar(128),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profile_cells_evidenced_ref CHECK (status <> 'EVIDENCED' OR evidence_ref IS NOT NULL),
  CONSTRAINT profile_cells_profile_cell_key UNIQUE (profile_key, profile_version, dimension, subject)
);

CREATE TABLE IF NOT EXISTS public.performance_budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_key varchar(64) NOT NULL,
  metric varchar(32) NOT NULL CHECK (metric IN ('startup', 'interaction', 'api', 'payload', 'memory', 'battery', 'storage', 'sync')),
  device_model varchar(128) NOT NULL,
  device_os varchar(64) NOT NULL,
  device_ram_mb integer NOT NULL CHECK (device_ram_mb > 0),
  device_storage_gb integer NOT NULL CHECK (device_storage_gb > 0),
  device_browser varchar(128) NOT NULL,
  network_profile varchar(64) NOT NULL,
  network_downlink_kbps integer NOT NULL CHECK (network_downlink_kbps > 0),
  network_rtt_ms integer NOT NULL CHECK (network_rtt_ms >= 0),
  power_condition varchar(128) NOT NULL,
  storage_condition varchar(128) NOT NULL,
  percentile integer NOT NULL CHECK (percentile BETWEEN 1 AND 100),
  sample_size integer NOT NULL CHECK (sample_size > 0),
  window_start timestamptz NOT NULL,
  window_end timestamptz NOT NULL,
  value numeric(16, 4) NOT NULL CHECK (value >= 0),
  unit varchar(32) NOT NULL,
  owner varchar(128) NOT NULL,
  evidence_ref varchar(256) NOT NULL,
  intent_id varchar(128) NOT NULL,
  request_digest char(64) NOT NULL,
  recorded_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT performance_budgets_window CHECK (window_end > window_start),
  CONSTRAINT performance_budgets_intent_key UNIQUE (intent_id)
);
CREATE INDEX IF NOT EXISTS idx_performance_budgets_profile_metric
  ON public.performance_budgets (profile_key, metric);

CREATE TABLE IF NOT EXISTS public.locale_admissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  locale varchar(35) NOT NULL,
  script char(4) NOT NULL,
  direction varchar(3) NOT NULL CHECK (direction IN ('ltr', 'rtl')),
  surface varchar(16) NOT NULL CHECK (surface IN ('web', 'native')),
  journey_coverage jsonb NOT NULL,
  translation_key_version varchar(64) NOT NULL,
  review_kind varchar(32) NOT NULL CHECK (review_kind IN ('professional', 'context_competent')),
  review_ref varchar(256) NOT NULL,
  a11y_ref varchar(256) NOT NULL,
  wcag_level varchar(16),
  outcome varchar(16) NOT NULL CHECK (outcome = 'ADMITTED'),
  intent_id varchar(128) NOT NULL,
  request_digest char(64) NOT NULL,
  recorded_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT locale_admissions_web_wcag CHECK (surface <> 'web' OR wcag_level = 'WCAG_2_2_AA'),
  CONSTRAINT locale_admissions_intent_key UNIQUE (intent_id)
);
CREATE INDEX IF NOT EXISTS idx_locale_admissions_locale_surface
  ON public.locale_admissions (locale, surface);

CREATE TABLE IF NOT EXISTS public.signal_inventories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inventory_type varchar(16) NOT NULL CHECK (inventory_type IN ('OPERATIONS', 'ANALYTICS', 'CRASH', 'REPLAY')),
  journey varchar(64) NOT NULL,
  signal_name varchar(64) NOT NULL,
  unit varchar(16) NOT NULL,
  outcome_values text[] NOT NULL CHECK (cardinality(outcome_values) BETWEEN 1 AND 10),
  fields jsonb NOT NULL,
  labels jsonb NOT NULL,
  retention_class varchar(64) NOT NULL,
  retention_days integer NOT NULL CHECK (retention_days BETWEEN 1 AND 400),
  alert_owner varchar(128) NOT NULL,
  runbook_ref varchar(256) NOT NULL,
  missing_signal_after_seconds integer NOT NULL CHECK (missing_signal_after_seconds BETWEEN 60 AND 604800),
  status varchar(16) NOT NULL CHECK (status = 'APPROVED'),
  intent_id varchar(128) NOT NULL,
  request_digest char(64) NOT NULL,
  approved_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT signal_inventories_intent_key UNIQUE (intent_id),
  CONSTRAINT signal_inventories_type_journey_signal_key UNIQUE (inventory_type, journey, signal_name)
);

CREATE TABLE IF NOT EXISTS public.operational_signal_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inventory_id uuid NOT NULL REFERENCES public.signal_inventories (id) ON DELETE RESTRICT,
  journey varchar(64) NOT NULL,
  signal_name varchar(64) NOT NULL,
  outcome varchar(64) NOT NULL,
  value numeric(20, 4),
  labels jsonb NOT NULL,
  fields jsonb NOT NULL,
  artifact_sha varchar(64) NOT NULL,
  observed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_operational_signal_events_journey_signal_observed
  ON public.operational_signal_events (journey, signal_name, observed_at DESC);

CREATE TABLE IF NOT EXISTS public.operational_signal_drops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  journey varchar(64) NOT NULL,
  signal_name varchar(64) NOT NULL,
  reason varchar(32) NOT NULL,
  dropped_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_operational_signal_drops_journey_dropped
  ON public.operational_signal_drops (journey, dropped_at DESC);

CREATE TABLE IF NOT EXISTS public.release_manifests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  environment varchar(64) NOT NULL,
  sequence integer NOT NULL CHECK (sequence > 0),
  manifest_digest char(64) NOT NULL,
  predecessor_digest char(64),
  cohort_key varchar(64) NOT NULL,
  profile_key varchar(64) NOT NULL,
  profile_version integer NOT NULL CHECK (profile_version > 0),
  not_before timestamptz NOT NULL,
  not_after timestamptz NOT NULL,
  enabled_operations text[] NOT NULL,
  manifest_bytes text NOT NULL CHECK (length(manifest_bytes) <= 65536),
  state varchar(16) NOT NULL CHECK (state IN ('ADMITTED', 'ACTIVE', 'SUSPENDED', 'REVOKED', 'SUPERSEDED')),
  intent_id varchar(128) NOT NULL,
  request_digest char(64) NOT NULL,
  admitted_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  state_changed_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT release_manifests_window CHECK (not_after > not_before),
  CONSTRAINT release_manifests_digest_key UNIQUE (manifest_digest),
  CONSTRAINT release_manifests_intent_key UNIQUE (intent_id),
  CONSTRAINT release_manifests_environment_sequence_key UNIQUE (environment, sequence)
);
CREATE INDEX IF NOT EXISTS idx_release_manifests_cohort_env_state
  ON public.release_manifests (cohort_key, environment, state);

CREATE TABLE IF NOT EXISTS public.manifest_transitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  manifest_id uuid NOT NULL REFERENCES public.release_manifests (id) ON DELETE RESTRICT,
  from_state varchar(16),
  to_state varchar(16) NOT NULL,
  receipt_digest char(64) NOT NULL,
  intent_id varchar(160) NOT NULL,
  request_digest char(64) NOT NULL,
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT manifest_transitions_intent_key UNIQUE (intent_id)
);
CREATE INDEX IF NOT EXISTS idx_manifest_transitions_manifest_created
  ON public.manifest_transitions (manifest_id, created_at);

CREATE TABLE IF NOT EXISTS public.cohort_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cohort_key varchar(64) NOT NULL,
  tenant_id uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  status varchar(16) NOT NULL CHECK (status IN ('ACTIVE', 'REMOVED')),
  added_manifest_digest char(64),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cohort_members_cohort_tenant_key UNIQUE (cohort_key, tenant_id)
);
CREATE INDEX IF NOT EXISTS idx_cohort_members_tenant_status
  ON public.cohort_members (tenant_id, status);

CREATE TABLE IF NOT EXISTS public.control_plane_audit_facts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  action varchar(64) NOT NULL,
  resource_type varchar(64) NOT NULL,
  resource_id uuid,
  outcome_code varchar(64) NOT NULL,
  actor_id uuid,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_control_plane_audit_facts_action_created
  ON public.control_plane_audit_facts (action, created_at DESC);

-- Append-only history: evidence, approvals, transitions, signal events and audit facts.

DROP TRIGGER IF EXISTS performance_budgets_append_only ON public.performance_budgets;
CREATE TRIGGER performance_budgets_append_only
  BEFORE UPDATE OR DELETE ON public.performance_budgets
  FOR EACH ROW EXECUTE FUNCTION public.cohort_profiles_append_only_guard();

DROP TRIGGER IF EXISTS locale_admissions_append_only ON public.locale_admissions;
CREATE TRIGGER locale_admissions_append_only
  BEFORE UPDATE OR DELETE ON public.locale_admissions
  FOR EACH ROW EXECUTE FUNCTION public.cohort_profiles_append_only_guard();

DROP TRIGGER IF EXISTS signal_inventories_append_only ON public.signal_inventories;
CREATE TRIGGER signal_inventories_append_only
  BEFORE UPDATE OR DELETE ON public.signal_inventories
  FOR EACH ROW EXECUTE FUNCTION public.cohort_profiles_append_only_guard();

DROP TRIGGER IF EXISTS operational_signal_events_append_only ON public.operational_signal_events;
CREATE TRIGGER operational_signal_events_append_only
  BEFORE UPDATE OR DELETE ON public.operational_signal_events
  FOR EACH ROW EXECUTE FUNCTION public.cohort_profiles_append_only_guard();

DROP TRIGGER IF EXISTS operational_signal_drops_append_only ON public.operational_signal_drops;
CREATE TRIGGER operational_signal_drops_append_only
  BEFORE UPDATE OR DELETE ON public.operational_signal_drops
  FOR EACH ROW EXECUTE FUNCTION public.cohort_profiles_append_only_guard();

DROP TRIGGER IF EXISTS manifest_transitions_append_only ON public.manifest_transitions;
CREATE TRIGGER manifest_transitions_append_only
  BEFORE UPDATE OR DELETE ON public.manifest_transitions
  FOR EACH ROW EXECUTE FUNCTION public.cohort_profiles_append_only_guard();

DROP TRIGGER IF EXISTS control_plane_audit_facts_append_only ON public.control_plane_audit_facts;
CREATE TRIGGER control_plane_audit_facts_append_only
  BEFORE UPDATE OR DELETE ON public.control_plane_audit_facts
  FOR EACH ROW EXECUTE FUNCTION public.cohort_profiles_append_only_guard();


-- Row level security: one static block per table. Only service_role (the NestJS
-- backend, which bypasses RLS) reaches these tables; direct client access is denied.

ALTER TABLE public.profile_cells ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.profile_cells FROM anon, authenticated;
DROP POLICY IF EXISTS profile_cells_deny_direct ON public.profile_cells;
CREATE POLICY profile_cells_deny_direct ON public.profile_cells
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.performance_budgets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.performance_budgets FROM anon, authenticated;
DROP POLICY IF EXISTS performance_budgets_deny_direct ON public.performance_budgets;
CREATE POLICY performance_budgets_deny_direct ON public.performance_budgets
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.locale_admissions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.locale_admissions FROM anon, authenticated;
DROP POLICY IF EXISTS locale_admissions_deny_direct ON public.locale_admissions;
CREATE POLICY locale_admissions_deny_direct ON public.locale_admissions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.signal_inventories ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.signal_inventories FROM anon, authenticated;
DROP POLICY IF EXISTS signal_inventories_deny_direct ON public.signal_inventories;
CREATE POLICY signal_inventories_deny_direct ON public.signal_inventories
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.operational_signal_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.operational_signal_events FROM anon, authenticated;
DROP POLICY IF EXISTS operational_signal_events_deny_direct ON public.operational_signal_events;
CREATE POLICY operational_signal_events_deny_direct ON public.operational_signal_events
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.operational_signal_drops ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.operational_signal_drops FROM anon, authenticated;
DROP POLICY IF EXISTS operational_signal_drops_deny_direct ON public.operational_signal_drops;
CREATE POLICY operational_signal_drops_deny_direct ON public.operational_signal_drops
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.release_manifests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.release_manifests FROM anon, authenticated;
DROP POLICY IF EXISTS release_manifests_deny_direct ON public.release_manifests;
CREATE POLICY release_manifests_deny_direct ON public.release_manifests
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.manifest_transitions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.manifest_transitions FROM anon, authenticated;
DROP POLICY IF EXISTS manifest_transitions_deny_direct ON public.manifest_transitions;
CREATE POLICY manifest_transitions_deny_direct ON public.manifest_transitions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.cohort_members ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.cohort_members FROM anon, authenticated;
DROP POLICY IF EXISTS cohort_members_deny_direct ON public.cohort_members;
CREATE POLICY cohort_members_deny_direct ON public.cohort_members
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.control_plane_audit_facts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.control_plane_audit_facts FROM anon, authenticated;
DROP POLICY IF EXISTS control_plane_audit_facts_deny_direct ON public.control_plane_audit_facts;
CREATE POLICY control_plane_audit_facts_deny_direct ON public.control_plane_audit_facts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
