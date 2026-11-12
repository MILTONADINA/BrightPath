-- Feature 78 (BPB-SECURITY-AUDIT, BP-AUDIT-EXPORT-001): audit evidence export
-- and tamper detection, migration step 1 (expand) plus the DB-enforced
-- append-only guard for chained facts (FR-007).
--
--   * audit_logs gains nullable chain columns (chain_scope, sequence,
--     prev_hash, event_hash), the FR-007 binding columns and the minimized
--     ip_pseudonym / ua_class. Existing writers keep working unchanged; the
--     raw ip_address / user_agent columns are retired only in a later
--     contract step after pseudonymization is verified (rollout step 6).
--   * fact_class separates authoritative facts from client telemetry written
--     by POST /audit-logs (FR-011); telemetry is never chained.
--   * security_audit_events.assertion_class labels client-asserted events.
--   * New tables: chain heads (per-scope sequence allocation), checkpoints,
--     export snapshots, disclosure receipts, exceptional grants, tombstones
--     and verification runs. RLS on, no direct client access; the NestJS
--     backend (service_role) predicates tenant and school on every query.
BEGIN;

-- ---------------------------------------------------------------- audit_logs
ALTER TABLE public.audit_logs
  ADD COLUMN IF NOT EXISTS chain_scope text,
  -- integer, not bigint: existing routes serialize raw audit_logs rows to JSON
  -- and a BigInt would break them; 2^31 facts per chain scope is far above
  -- the 5 million per tenant design point.
  ADD COLUMN IF NOT EXISTS sequence integer,
  ADD COLUMN IF NOT EXISTS prev_hash text,
  ADD COLUMN IF NOT EXISTS event_hash text,
  ADD COLUMN IF NOT EXISTS chain_origin text,
  ADD COLUMN IF NOT EXISTS sealed_at timestamptz,
  ADD COLUMN IF NOT EXISTS fact_class text NOT NULL DEFAULT 'AUTHORITATIVE',
  ADD COLUMN IF NOT EXISTS catalogue_operation_id text,
  ADD COLUMN IF NOT EXISTS intent_id uuid,
  ADD COLUMN IF NOT EXISTS outcome_version integer,
  ADD COLUMN IF NOT EXISTS correction_of uuid,
  ADD COLUMN IF NOT EXISTS ip_pseudonym text,
  ADD COLUMN IF NOT EXISTS ua_class text;

ALTER TABLE public.audit_logs
  DROP CONSTRAINT IF EXISTS audit_logs_fact_class_check;
ALTER TABLE public.audit_logs
  ADD CONSTRAINT audit_logs_fact_class_check
  CHECK (fact_class IN ('AUTHORITATIVE', 'CLIENT_TELEMETRY'));
ALTER TABLE public.audit_logs
  DROP CONSTRAINT IF EXISTS audit_logs_chain_shape_check;
ALTER TABLE public.audit_logs
  ADD CONSTRAINT audit_logs_chain_shape_check CHECK (
    (sequence IS NULL AND prev_hash IS NULL AND event_hash IS NULL)
    OR (
      fact_class = 'AUTHORITATIVE'
      AND chain_scope IS NOT NULL
      AND sequence >= 1
      AND prev_hash ~ '^[0-9a-f]{64}$'
      AND event_hash ~ '^[0-9a-f]{64}$'
      AND chain_origin IN ('APPEND', 'SEALED', 'PRE_CHAIN')
    )
  );

-- FR-011: client-reported rows already written by POST /audit-logs.
UPDATE public.audit_logs
   SET fact_class = 'CLIENT_TELEMETRY'
 WHERE sequence IS NULL
   AND (action = 'client.reported' OR resource_type = 'client_telemetry');

CREATE UNIQUE INDEX IF NOT EXISTS audit_logs_chain_scope_sequence_key
  ON public.audit_logs (chain_scope, sequence)
  WHERE sequence IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_audit_logs_unsealed
  ON public.audit_logs (tenant_id, created_at, id)
  WHERE sequence IS NULL AND fact_class = 'AUTHORITATIVE';

-- FR-007: a chained fact is append-only. Corrections are new linked facts
-- (correction_of). Deletion of a chained fact is refused unless the dedicated
-- purge path sets brightpath.audit_purge (it writes a signed tombstone) or the
-- owning tenant row itself is being erased by the governed cascade.
CREATE OR REPLACE FUNCTION public.audit_logs_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.sequence IS NOT NULL THEN
      RAISE EXCEPTION 'audit_logs: chained audit facts are append-only'
        USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;
  IF OLD.sequence IS NOT NULL
     AND coalesce(current_setting('brightpath.audit_purge', true), '') <> 'on'
     AND EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = OLD.tenant_id) THEN
    RAISE EXCEPTION 'audit_logs: chained audit facts are append-only'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS audit_logs_append_only ON public.audit_logs;
CREATE TRIGGER audit_logs_append_only
  BEFORE UPDATE OR DELETE ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.audit_logs_append_only_guard();

REVOKE UPDATE, DELETE, TRUNCATE ON public.audit_logs FROM anon, authenticated;

-- ------------------------------------------------------ security_audit_events
ALTER TABLE public.security_audit_events
  ADD COLUMN IF NOT EXISTS assertion_class text NOT NULL DEFAULT 'CLIENT_ASSERTED';
ALTER TABLE public.security_audit_events
  DROP CONSTRAINT IF EXISTS security_audit_events_assertion_class_check;
ALTER TABLE public.security_audit_events
  ADD CONSTRAINT security_audit_events_assertion_class_check
  CHECK (assertion_class IN ('CLIENT_ASSERTED', 'SERVER_AUTHORITATIVE'));

-- ----------------------------------------------------------- audit_chain_heads
-- One row per chain scope; the row lock serializes appends within a scope
-- only, so unrelated tenants never wait on each other (NFR scale).
CREATE TABLE IF NOT EXISTS public.audit_chain_heads (
  chain_scope   text PRIMARY KEY,
  tenant_id     uuid REFERENCES public.tenants(id) ON DELETE CASCADE,
  last_sequence bigint NOT NULL DEFAULT 0 CHECK (last_sequence >= 0),
  last_hash     text NOT NULL CHECK (last_hash ~ '^[0-9a-f]{64}$'),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT audit_chain_heads_scope_check CHECK (
    (chain_scope = 'platform' AND tenant_id IS NULL)
    OR (tenant_id IS NOT NULL AND chain_scope = tenant_id::text)
  )
);

-- ----------------------------------------------------- audit_chain_checkpoints
CREATE TABLE IF NOT EXISTS public.audit_chain_checkpoints (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chain_scope      text NOT NULL,
  tenant_id        uuid REFERENCES public.tenants(id) ON DELETE CASCADE,
  through_sequence bigint NOT NULL CHECK (through_sequence >= 1),
  head_hash        text NOT NULL CHECK (head_hash ~ '^[0-9a-f]{64}$'),
  signature        text NOT NULL CHECK (btrim(signature) <> ''),
  key_ref          text NOT NULL CHECK (btrim(key_ref) <> ''),
  mirror_ref       text NOT NULL CHECK (btrim(mirror_ref) <> ''),
  created_at       timestamptz NOT NULL,
  CONSTRAINT audit_chain_checkpoints_scope_seq_key UNIQUE (chain_scope, through_sequence),
  CONSTRAINT audit_chain_checkpoints_scope_check CHECK (
    (chain_scope = 'platform' AND tenant_id IS NULL)
    OR (tenant_id IS NOT NULL AND chain_scope = tenant_id::text)
  )
);

-- ------------------------------------------------------- audit_export_snapshots
CREATE TABLE IF NOT EXISTS public.audit_export_snapshots (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  scope_kind         text NOT NULL CHECK (scope_kind IN ('TENANT', 'SCHOOL')),
  requested_by       uuid NOT NULL,
  purpose            text NOT NULL CHECK (purpose IN ('RETENTION', 'LEGAL_HOLD')),
  purpose_reference  text NOT NULL CHECK (btrim(purpose_reference) <> ''),
  recipient          text NOT NULL CHECK (btrim(recipient) <> ''),
  destination        text NOT NULL CHECK (btrim(destination) <> ''),
  irreversible_ack_at timestamptz NOT NULL,
  window_start       timestamptz NOT NULL,
  window_end         timestamptz NOT NULL,
  chain_scope        text NOT NULL,
  first_sequence     bigint,
  upper_sequence     bigint NOT NULL CHECK (upper_sequence >= 0),
  declared_total     bigint NOT NULL CHECK (declared_total >= 0),
  completeness       text NOT NULL CHECK (completeness IN ('COMPLETE', 'PARTIAL')),
  policy_version     text NOT NULL,
  manifest           jsonb NOT NULL CHECK (jsonb_typeof(manifest) = 'object'),
  manifest_digest    text NOT NULL CHECK (manifest_digest ~ '^[0-9a-f]{64}$'),
  intent_id          uuid NOT NULL,
  request_digest     text NOT NULL,
  expires_at         timestamptz NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT audit_export_snapshots_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT audit_export_snapshots_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT audit_export_snapshots_scope_check
    CHECK ((scope_kind = 'SCHOOL') = (organization_id IS NOT NULL)),
  CONSTRAINT audit_export_snapshots_chain_scope_check
    CHECK (chain_scope = tenant_id::text),
  CONSTRAINT audit_export_snapshots_window_check CHECK (window_end > window_start),
  CONSTRAINT audit_export_snapshots_expiry_check CHECK (expires_at > created_at)
);
CREATE INDEX IF NOT EXISTS idx_audit_export_snapshots_tenant_created
  ON public.audit_export_snapshots (tenant_id, created_at DESC);

-- ------------------------------------------------------ audit_exceptional_grants
-- Two distinct principals, mandatory expiry of at most 60 minutes (O-05-2).
CREATE TABLE IF NOT EXISTS public.audit_exceptional_grants (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  grantee_id        uuid NOT NULL,
  requester_id      uuid NOT NULL,
  approver_id       uuid,
  purpose           text NOT NULL CHECK (purpose IN ('INCIDENT_INVESTIGATION', 'LEGAL_HOLD', 'RIGHTS_REQUEST')),
  purpose_reference text NOT NULL CHECK (btrim(purpose_reference) <> ''),
  intent_id         uuid NOT NULL,
  requested_at      timestamptz NOT NULL DEFAULT now(),
  approved_at       timestamptz,
  expires_at        timestamptz NOT NULL,
  revoked_at        timestamptz,
  revoked_by        uuid,
  CONSTRAINT audit_exceptional_grants_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT audit_exceptional_grants_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT audit_exceptional_grants_two_person CHECK (
    approver_id IS NULL
    OR (approver_id <> grantee_id AND approver_id <> requester_id)
  ),
  CONSTRAINT audit_exceptional_grants_approval_pair
    CHECK ((approver_id IS NULL) = (approved_at IS NULL)),
  CONSTRAINT audit_exceptional_grants_expiry CHECK (
    expires_at > requested_at AND expires_at <= requested_at + interval '60 minutes'
  )
);
CREATE INDEX IF NOT EXISTS idx_audit_exceptional_grants_grantee
  ON public.audit_exceptional_grants (tenant_id, grantee_id, expires_at DESC);

-- --------------------------------------------------- audit_disclosure_receipts
-- Auditor of the auditor (FR-010): written by a separate path before bytes.
CREATE TABLE IF NOT EXISTS public.audit_disclosure_receipts (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id       uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  actor_id              uuid NOT NULL,
  actor_kind            text NOT NULL CHECK (actor_kind IN ('TENANT_PRINCIPAL', 'SUPPORT')),
  kind                  text NOT NULL CHECK (kind IN (
                          'READ', 'EXPORT_CREATED', 'DOWNLOAD', 'VERIFY',
                          'GRANT_REQUESTED', 'GRANT_APPROVED', 'GRANT_REVOKED', 'DENIED')),
  route                 text NOT NULL,
  purpose               text,
  snapshot_id           uuid,
  grant_id              uuid,
  capability_hash       text,
  capability_expires_at timestamptz,
  correlation_id        text,
  granted_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT audit_disclosure_receipts_snapshot_fk
    FOREIGN KEY (snapshot_id, tenant_id)
    REFERENCES public.audit_export_snapshots (id, tenant_id),
  CONSTRAINT audit_disclosure_receipts_grant_fk
    FOREIGN KEY (grant_id, tenant_id)
    REFERENCES public.audit_exceptional_grants (id, tenant_id)
);
CREATE INDEX IF NOT EXISTS idx_audit_disclosure_receipts_tenant_kind
  ON public.audit_disclosure_receipts (tenant_id, kind, granted_at DESC);

-- ------------------------------------------------------------- audit_tombstones
CREATE TABLE IF NOT EXISTS public.audit_tombstones (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chain_scope   text NOT NULL,
  tenant_id     uuid REFERENCES public.tenants(id) ON DELETE CASCADE,
  from_sequence bigint NOT NULL CHECK (from_sequence >= 1),
  to_sequence   bigint NOT NULL,
  last_hash     text NOT NULL CHECK (last_hash ~ '^[0-9a-f]{64}$'),
  reason        text NOT NULL CHECK (btrim(reason) <> ''),
  policy_ref    text NOT NULL CHECK (btrim(policy_ref) <> ''),
  signature     text NOT NULL CHECK (btrim(signature) <> ''),
  created_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT audit_tombstones_range CHECK (to_sequence >= from_sequence),
  CONSTRAINT audit_tombstones_scope_check CHECK (
    (chain_scope = 'platform' AND tenant_id IS NULL)
    OR (tenant_id IS NOT NULL AND chain_scope = tenant_id::text)
  )
);

-- ------------------------------------------------------ audit_verification_runs
CREATE TABLE IF NOT EXISTS public.audit_verification_runs (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chain_scope      text NOT NULL,
  tenant_id        uuid REFERENCES public.tenants(id) ON DELETE CASCADE,
  mode             text NOT NULL CHECK (mode IN ('SCHEDULED', 'ON_DEMAND', 'EXPORT')),
  from_sequence    bigint NOT NULL,
  through_sequence bigint NOT NULL,
  result           text NOT NULL CHECK (result IN ('VERIFIED', 'BROKEN')),
  break_class      text,
  break_sequence   bigint,
  alerted_at       timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT audit_verification_runs_break_shape
    CHECK ((result = 'BROKEN') = (break_class IS NOT NULL)),
  CONSTRAINT audit_verification_runs_scope_check CHECK (
    (chain_scope = 'platform' AND tenant_id IS NULL)
    OR (tenant_id IS NOT NULL AND chain_scope = tenant_id::text)
  )
);
CREATE INDEX IF NOT EXISTS idx_audit_verification_runs_scope
  ON public.audit_verification_runs (chain_scope, created_at DESC);

-- Evidence tables are append-only (snapshots immutable once created).
CREATE OR REPLACE FUNCTION public.audit_evidence_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'DELETE'
     AND OLD.tenant_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = OLD.tenant_id) THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION '%: audit evidence rows are append-only', TG_TABLE_NAME
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS audit_chain_checkpoints_append_only ON public.audit_chain_checkpoints;
CREATE TRIGGER audit_chain_checkpoints_append_only
  BEFORE UPDATE OR DELETE ON public.audit_chain_checkpoints
  FOR EACH ROW EXECUTE FUNCTION public.audit_evidence_append_only_guard();
DROP TRIGGER IF EXISTS audit_export_snapshots_append_only ON public.audit_export_snapshots;
CREATE TRIGGER audit_export_snapshots_append_only
  BEFORE UPDATE OR DELETE ON public.audit_export_snapshots
  FOR EACH ROW EXECUTE FUNCTION public.audit_evidence_append_only_guard();
DROP TRIGGER IF EXISTS audit_disclosure_receipts_append_only ON public.audit_disclosure_receipts;
CREATE TRIGGER audit_disclosure_receipts_append_only
  BEFORE UPDATE OR DELETE ON public.audit_disclosure_receipts
  FOR EACH ROW EXECUTE FUNCTION public.audit_evidence_append_only_guard();
DROP TRIGGER IF EXISTS audit_tombstones_append_only ON public.audit_tombstones;
CREATE TRIGGER audit_tombstones_append_only
  BEFORE UPDATE OR DELETE ON public.audit_tombstones
  FOR EACH ROW EXECUTE FUNCTION public.audit_evidence_append_only_guard();
DROP TRIGGER IF EXISTS audit_verification_runs_append_only ON public.audit_verification_runs;
CREATE TRIGGER audit_verification_runs_append_only
  BEFORE UPDATE OR DELETE ON public.audit_verification_runs
  FOR EACH ROW EXECUTE FUNCTION public.audit_evidence_append_only_guard();

-- ------------------------------------------------------------------- RLS
ALTER TABLE public.audit_chain_heads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_chain_checkpoints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_export_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_exceptional_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_disclosure_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_tombstones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_verification_runs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS audit_chain_heads_deny_direct ON public.audit_chain_heads;
CREATE POLICY audit_chain_heads_deny_direct ON public.audit_chain_heads
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS audit_chain_checkpoints_deny_direct ON public.audit_chain_checkpoints;
CREATE POLICY audit_chain_checkpoints_deny_direct ON public.audit_chain_checkpoints
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS audit_export_snapshots_deny_direct ON public.audit_export_snapshots;
CREATE POLICY audit_export_snapshots_deny_direct ON public.audit_export_snapshots
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS audit_exceptional_grants_deny_direct ON public.audit_exceptional_grants;
CREATE POLICY audit_exceptional_grants_deny_direct ON public.audit_exceptional_grants
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS audit_disclosure_receipts_deny_direct ON public.audit_disclosure_receipts;
CREATE POLICY audit_disclosure_receipts_deny_direct ON public.audit_disclosure_receipts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS audit_tombstones_deny_direct ON public.audit_tombstones;
CREATE POLICY audit_tombstones_deny_direct ON public.audit_tombstones
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS audit_verification_runs_deny_direct ON public.audit_verification_runs;
CREATE POLICY audit_verification_runs_deny_direct ON public.audit_verification_runs
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.audit_chain_heads FROM anon, authenticated;
REVOKE ALL ON public.audit_chain_checkpoints FROM anon, authenticated;
REVOKE ALL ON public.audit_export_snapshots FROM anon, authenticated;
REVOKE ALL ON public.audit_exceptional_grants FROM anon, authenticated;
REVOKE ALL ON public.audit_disclosure_receipts FROM anon, authenticated;
REVOKE ALL ON public.audit_tombstones FROM anon, authenticated;
REVOKE ALL ON public.audit_verification_runs FROM anon, authenticated;

COMMIT;
