-- Feature 78 FR-004 / FR-007 (owner decision 2026-11-17).
--
-- Closed catalogue class: CONTROL_PLANE (CLAUDE.md rule 5, STRUCT-CLOSED-CLASS).
-- Owner: platform operations. There is NO tenant_id column. audit_logs.tenant_id
-- stays NOT NULL; platform-operator actions are sealed here, never by making
-- that column nullable. Scope is server-derived: chain_scope is fixed to
-- 'platform' and principal_type is fixed to PLATFORM_OPERATOR. No tenant route
-- writes this table. anon and authenticated have no grants.
--
-- Authorization contract: NestJS service_role only, and only after the caller
-- is a platform-operator principal. Tenant principals are refused in the
-- service before any insert. RLS is enabled and forced with deny policies for
-- anon and authenticated. UPDATE and DELETE are refused by trigger (append-only);
-- a correction is a new linked fact (correction_of), same rule as audit_logs.
-- Hash columns match the tenant seal (prev_hash, event_hash, sequence,
-- chain_scope, chain_origin, sealed_at) so the same canonical hash verifies.
-- Scope classes (scripts/check-migration-review.mjs):
--   platform_audit_log  CONTROL_PLANE  owner: platform operations; backend platform-operator audit sealing only
-- Restore path: forward-only; a new sealed append-only table with no data migration.
--   To roll back, drop it in a new migration; audit_logs is not touched.
BEGIN;

CREATE TABLE public.platform_audit_log (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                uuid REFERENCES public.users(id) ON DELETE SET NULL,
  principal_type         text NOT NULL,
  action                 varchar(255) NOT NULL,
  resource_type          varchar(100) NOT NULL,
  resource_id            uuid,
  school_id              uuid,
  changes                jsonb,
  ip_address             inet,
  user_agent             text,
  status                 varchar(50) NOT NULL,
  created_at             timestamptz(6) NOT NULL DEFAULT now(),
  chain_scope            text,
  sequence               integer,
  prev_hash              text,
  event_hash             text,
  chain_origin           text,
  sealed_at              timestamptz(6),
  fact_class             text NOT NULL DEFAULT 'AUTHORITATIVE',
  catalogue_operation_id text,
  intent_id              uuid,
  outcome_version        integer,
  correction_of          uuid,
  ip_pseudonym           text,
  ua_class               text,
  CONSTRAINT platform_audit_log_principal_check
    CHECK (principal_type = 'PLATFORM_OPERATOR'),
  CONSTRAINT platform_audit_log_fact_class_check
    CHECK (fact_class IN ('AUTHORITATIVE', 'CLIENT_TELEMETRY')),
  CONSTRAINT platform_audit_log_chain_shape_check CHECK (
    (sequence IS NULL AND prev_hash IS NULL AND event_hash IS NULL AND chain_scope IS NULL)
    OR (
      fact_class = 'AUTHORITATIVE'
      AND chain_scope = 'platform'
      AND sequence >= 1
      AND prev_hash ~ '^[0-9a-f]{64}$'
      AND event_hash ~ '^[0-9a-f]{64}$'
      AND chain_origin IN ('APPEND', 'SEALED', 'PRE_CHAIN')
    )
  )
);

COMMENT ON TABLE public.platform_audit_log IS
  'Feature 78 CONTROL_PLANE (CLAUDE.md rule 5); owner: platform operations; no tenant_id by declared class; append-only hash chain for platform-operator principals; no tenant route.';

CREATE UNIQUE INDEX platform_audit_log_scope_sequence_key
  ON public.platform_audit_log (chain_scope, sequence)
  WHERE sequence IS NOT NULL;

CREATE INDEX platform_audit_log_unsealed_idx
  ON public.platform_audit_log (created_at, id)
  WHERE sequence IS NULL AND fact_class = 'AUTHORITATIVE';

CREATE OR REPLACE FUNCTION public.platform_audit_log_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  -- A chained fact is immutable. An unsealed row may be sealed once (the
  -- platform seal path). DELETE is never allowed; a correction is a new fact.
  IF TG_OP = 'UPDATE' AND OLD.sequence IS NULL THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'platform_audit_log: platform audit facts are append-only'
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS platform_audit_log_append_only ON public.platform_audit_log;
CREATE TRIGGER platform_audit_log_append_only
  BEFORE UPDATE OR DELETE ON public.platform_audit_log
  FOR EACH ROW EXECUTE FUNCTION public.platform_audit_log_append_only_guard();

ALTER TABLE public.platform_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_audit_log FORCE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.platform_audit_log FROM PUBLIC;
REVOKE ALL ON TABLE public.platform_audit_log FROM anon;
REVOKE ALL ON TABLE public.platform_audit_log FROM authenticated;
REVOKE ALL ON FUNCTION public.platform_audit_log_append_only_guard() FROM PUBLIC;

DROP POLICY IF EXISTS platform_audit_log_deny_anon ON public.platform_audit_log;
CREATE POLICY platform_audit_log_deny_anon
  ON public.platform_audit_log
  AS RESTRICTIVE
  FOR ALL
  TO anon
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS platform_audit_log_deny_authenticated ON public.platform_audit_log;
CREATE POLICY platform_audit_log_deny_authenticated
  ON public.platform_audit_log
  AS RESTRICTIVE
  FOR ALL
  TO authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
