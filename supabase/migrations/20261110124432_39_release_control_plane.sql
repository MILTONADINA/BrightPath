-- Feature 39 (BPA-TYPED-OFFLINE): release-control plane (FR-010, FR-011, FR-013, FR-015).
-- Columns mirror backend/prisma/schema.prisma models release_operation_catalogue,
-- release_profile_manifests, release_admission_receipts, release_tcb_components and
-- release_control_state.
--
-- Closed class: PLATFORM_CONTROL_PLANE (scripts/migration-rls-control-plane-allowlist.json).
-- None of these tables carries tenant_id: they describe the platform release itself,
-- hold no tenant or learner data, and their scope is derived on the server from the
-- platform-operator capability (never from a caller-selected tenant). Browser roles have
-- no access: RLS is enabled with a deny-direct policy and anon/authenticated privileges
-- are revoked; only the NestJS backend (service_role) reads or writes them.
-- The catalogue, manifests, receipts and TCB components are append-only facts; the
-- singleton release_control_state row (id = 1) is the only mutable record and is seeded
-- here at generation 0, not disabled, so activation and emergency disable have a row to
-- compare-and-set (the backend fails closed when it is absent).
BEGIN;

CREATE OR REPLACE FUNCTION public.bp_release_control_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'release-control facts are append-only (%)', TG_TABLE_NAME
    USING ERRCODE = 'check_violation';
END;
$$;
REVOKE ALL ON FUNCTION public.bp_release_control_append_only_guard() FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS public.release_operation_catalogue (
  catalogue_operation_id varchar(160) PRIMARY KEY,
  operation_class        varchar(40)  NOT NULL,
  artifact_member        varchar(200) NOT NULL,
  binding                varchar(300) NOT NULL,
  requirement_id         varchar(80)  NOT NULL,
  acceptance_ids         text[]       NOT NULL DEFAULT '{}',
  scope_kind             varchar(40)  NOT NULL,
  data_class             varchar(60)  NOT NULL,
  effect_class           varchar(20)  NOT NULL,
  authn_class            varchar(40)  NOT NULL,
  dependencies           text[]       NOT NULL DEFAULT '{}',
  gates                  text[]       NOT NULL DEFAULT '{}',
  audit_policy           varchar(120) NOT NULL,
  recovery_path          varchar(200) NOT NULL,
  digest                 varchar(80)  NOT NULL,
  created_at             timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT release_operation_catalogue_binding_key UNIQUE (binding)
);

CREATE TABLE IF NOT EXISTS public.release_profile_manifests (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  manifest_id          varchar(120) NOT NULL,
  generation           integer      NOT NULL CHECK (generation >= 0),
  artifact_manifest_id varchar(200) NOT NULL,
  catalogue_digest     varchar(200) NOT NULL,
  signer_set           text[]       NOT NULL DEFAULT '{}',
  tenant_ids           text[]       NOT NULL DEFAULT '{}',
  operation_ids        text[]       NOT NULL DEFAULT '{}',
  effective_from       timestamptz(6) NOT NULL,
  effective_to         timestamptz(6) NOT NULL,
  supersedes           varchar(120),
  manifest_digest      varchar(64)  NOT NULL,
  created_at           timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT release_profile_manifests_manifest_id_key UNIQUE (manifest_id),
  CONSTRAINT release_profile_manifests_window_check CHECK (effective_to > effective_from)
);
CREATE INDEX IF NOT EXISTS release_profile_manifests_generation_idx
  ON public.release_profile_manifests (generation);

CREATE TABLE IF NOT EXISTS public.release_admission_receipts (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  intent_id      uuid         NOT NULL,
  action         varchar(32)  NOT NULL,
  result         varchar(32)  NOT NULL,
  reasons        text[]       NOT NULL DEFAULT '{}',
  manifest_id    varchar(120),
  generation     integer,
  request_digest varchar(64)  NOT NULL,
  actor_user_id  uuid         NOT NULL,
  created_at     timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT release_admission_receipts_intent_key UNIQUE (intent_id),
  CONSTRAINT release_admission_receipts_action_check
    CHECK (action IN ('ADMIT', 'ACTIVATE', 'ROLLBACK', 'EMERGENCY_DISABLE')),
  CONSTRAINT release_admission_receipts_result_check
    CHECK (result IN ('ADMITTED', 'REFUSED', 'ACTIVATED', 'DENIED', 'DISABLED'))
);
CREATE INDEX IF NOT EXISTS release_admission_receipts_created_idx
  ON public.release_admission_receipts (created_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS public.release_tcb_components (
  name        varchar(40) PRIMARY KEY,
  digest      varchar(80) NOT NULL,
  admitted_at timestamptz(6) NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.release_control_state (
  id                 integer PRIMARY KEY,
  active_generation  integer NOT NULL DEFAULT 0 CHECK (active_generation >= 0),
  active_manifest_id varchar(120),
  emergency_disabled boolean NOT NULL DEFAULT false,
  disabled_reason    varchar(500),
  version            integer NOT NULL DEFAULT 0 CHECK (version >= 0),
  updated_at         timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT release_control_state_singleton_check CHECK (id = 1)
);
INSERT INTO public.release_control_state (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.release_operation_catalogue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.release_profile_manifests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.release_admission_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.release_tcb_components ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.release_control_state ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS release_operation_catalogue_deny_direct ON public.release_operation_catalogue;
CREATE POLICY release_operation_catalogue_deny_direct ON public.release_operation_catalogue
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS release_profile_manifests_deny_direct ON public.release_profile_manifests;
CREATE POLICY release_profile_manifests_deny_direct ON public.release_profile_manifests
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS release_admission_receipts_deny_direct ON public.release_admission_receipts;
CREATE POLICY release_admission_receipts_deny_direct ON public.release_admission_receipts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS release_tcb_components_deny_direct ON public.release_tcb_components;
CREATE POLICY release_tcb_components_deny_direct ON public.release_tcb_components
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS release_control_state_deny_direct ON public.release_control_state;
CREATE POLICY release_control_state_deny_direct ON public.release_control_state
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP TRIGGER IF EXISTS release_operation_catalogue_append_only ON public.release_operation_catalogue;
CREATE TRIGGER release_operation_catalogue_append_only
  BEFORE UPDATE OR DELETE ON public.release_operation_catalogue
  FOR EACH ROW EXECUTE FUNCTION public.bp_release_control_append_only_guard();
DROP TRIGGER IF EXISTS release_profile_manifests_append_only ON public.release_profile_manifests;
CREATE TRIGGER release_profile_manifests_append_only
  BEFORE UPDATE OR DELETE ON public.release_profile_manifests
  FOR EACH ROW EXECUTE FUNCTION public.bp_release_control_append_only_guard();
DROP TRIGGER IF EXISTS release_admission_receipts_append_only ON public.release_admission_receipts;
CREATE TRIGGER release_admission_receipts_append_only
  BEFORE UPDATE OR DELETE ON public.release_admission_receipts
  FOR EACH ROW EXECUTE FUNCTION public.bp_release_control_append_only_guard();
DROP TRIGGER IF EXISTS release_tcb_components_append_only ON public.release_tcb_components;
CREATE TRIGGER release_tcb_components_append_only
  BEFORE UPDATE OR DELETE ON public.release_tcb_components
  FOR EACH ROW EXECUTE FUNCTION public.bp_release_control_append_only_guard();

DROP TRIGGER IF EXISTS release_operation_catalogue_no_truncate ON public.release_operation_catalogue;
CREATE TRIGGER release_operation_catalogue_no_truncate
  BEFORE TRUNCATE ON public.release_operation_catalogue
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_release_control_append_only_guard();
DROP TRIGGER IF EXISTS release_profile_manifests_no_truncate ON public.release_profile_manifests;
CREATE TRIGGER release_profile_manifests_no_truncate
  BEFORE TRUNCATE ON public.release_profile_manifests
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_release_control_append_only_guard();
DROP TRIGGER IF EXISTS release_admission_receipts_no_truncate ON public.release_admission_receipts;
CREATE TRIGGER release_admission_receipts_no_truncate
  BEFORE TRUNCATE ON public.release_admission_receipts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_release_control_append_only_guard();
DROP TRIGGER IF EXISTS release_tcb_components_no_truncate ON public.release_tcb_components;
CREATE TRIGGER release_tcb_components_no_truncate
  BEFORE TRUNCATE ON public.release_tcb_components
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_release_control_append_only_guard();

REVOKE ALL ON TABLE public.release_operation_catalogue FROM anon, authenticated;
REVOKE ALL ON TABLE public.release_profile_manifests FROM anon, authenticated;
REVOKE ALL ON TABLE public.release_admission_receipts FROM anon, authenticated;
REVOKE ALL ON TABLE public.release_tcb_components FROM anon, authenticated;
REVOKE ALL ON TABLE public.release_control_state FROM anon, authenticated;

COMMIT;
