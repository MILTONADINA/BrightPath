-- ADR-012 F18 (threat T11): append-only custody audit trail for native sessions.
--
-- One row per custody event: native bind, native logout (cutoff set), capability
-- revoke (accepted, rejected, idempotent replay), device-session revoke, and the
-- provider's answer to the online logout revoke (accepted, explicit rejection,
-- indeterminate). The backend writes each row in the same transaction as the
-- event's own state change (backend/src/auth/native-custody-audit.helper.ts).
--
-- What a row holds: event, outcome, actor class (a closed list of how the caller
-- proved itself; never a role label), the backend session id (user_sessions.id),
-- the verified user and tenant when there are any, and the database time.
-- What a row never holds: an access token, a refresh token, a revocation
-- capability or its digest (ADR-012 F18 forbids both), a provider session id,
-- a device identifier, a password or request headers. There is no column for
-- any of them.
--
-- Why a new table (docs/evidence/native/adr-012-f18-custody-audit-20261128.md):
-- audit_logs.tenant_id is NOT NULL, but a native session of a platform actor has
-- no tenant, and a refused capability revoke has no verified tenant at all (the
-- tenant inside a refused capability is unauthenticated routing metadata, so it
-- must never select a tenant audit chain). platform_audit_log admits only
-- PLATFORM_OPERATOR principals; session_custody_audit_events requires a custody
-- evidence receipt. None can hold this row.
--
-- CLAUDE.md rule 5 scope declaration: tenant-scoped history whose tenant_id is
-- nullable for exactly two server-derived reasons, the same as its parents
-- public.user_sessions and public.native_session_revocations: (1) a platform
-- actor's provider session carries no tenant; (2) a refused capability revoke
-- has no verified principal, so tenant_id and user_id are NULL by construction
-- and only the presented session id is kept. No request field names a tenant.
-- Every backend read and write that has a tenant predicates it explicitly
-- (service_role bypasses RLS). anon and authenticated have no grant and a
-- constant-deny policy; service_role is the only writer and may only INSERT
-- and SELECT.
--
-- history: native_session_custody_events=audit
-- History (INV-TENANCY-030): an audit history. UPDATE and DELETE are refused by
-- a BEFORE row trigger and TRUNCATE by a BEFORE statement trigger, both on a
-- raising function. user_id and session_id carry no foreign key on purpose: a
-- row must outlive the session and the account it describes, and a foreign key
-- would either cascade (a delete the guard refuses) or block account deletion.
--
-- Restore path: additive and forward-only. The file creates one table, one
-- function, two triggers, one policy and one index, and alters nothing that
-- existed before it. Reversal is a new migration that drops the triggers, the
-- function and the table, in that order; rows written since apply are lost by
-- that removal, so export them first if they must be kept.

BEGIN;

CREATE TABLE public.native_session_custody_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES public.tenants(id),
  user_id uuid,
  session_id uuid,
  event text NOT NULL,
  outcome text NOT NULL,
  actor_class text NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT native_session_custody_events_event_check CHECK (
    event IN ('BIND', 'LOGOUT', 'CAPABILITY_REVOKE', 'DEVICE_SESSION_REVOKE', 'PROVIDER_REVOCATION')
  ),
  CONSTRAINT native_session_custody_events_outcome_check CHECK (
    outcome IN ('ACCEPTED', 'REJECTED', 'REPLAY', 'INDETERMINATE')
  ),
  CONSTRAINT native_session_custody_events_actor_check CHECK (
    actor_class IN ('NATIVE_SESSION_HOLDER', 'CAPABILITY_PRESENTER', 'SESSION_OWNER', 'IDENTITY_PROVIDER')
  ),
  -- A replay exists only for the idempotent capability revoke; an indeterminate
  -- outcome only for the provider's answer.
  CONSTRAINT native_session_custody_events_replay_check CHECK (
    outcome <> 'REPLAY' OR event = 'CAPABILITY_REVOKE'
  ),
  CONSTRAINT native_session_custody_events_indeterminate_check CHECK (
    outcome <> 'INDETERMINATE' OR event = 'PROVIDER_REVOCATION'
  ),
  -- Only an accepted or replayed event, or a rejection of a verified caller,
  -- names a principal; a refused capability names none.
  CONSTRAINT native_session_custody_events_presenter_check CHECK (
    actor_class <> 'CAPABILITY_PRESENTER' OR outcome <> 'REJECTED'
    OR (tenant_id IS NULL AND user_id IS NULL)
  )
);

COMMENT ON TABLE public.native_session_custody_events IS
  'ADR-012 F18 append-only native custody audit trail. Service-only. Holds event, outcome, actor class, session id, verified user/tenant and time; never a token, capability or capability digest.';

-- Tenant access path: every tenant read filters on the tenant, then the session.
CREATE INDEX native_session_custody_events_tenant_idx
  ON public.native_session_custody_events (tenant_id, session_id, occurred_at);

CREATE FUNCTION public.bp_native_session_custody_events_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'native_session_custody_events.append_only'
    USING ERRCODE = 'check_violation', DETAIL = lower(TG_OP) || '_refused';
END;
$$;

REVOKE ALL ON FUNCTION public.bp_native_session_custody_events_guard() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER native_session_custody_events_append_only
  BEFORE UPDATE OR DELETE ON public.native_session_custody_events
  FOR EACH ROW EXECUTE FUNCTION public.bp_native_session_custody_events_guard();

CREATE TRIGGER native_session_custody_events_no_truncate
  BEFORE TRUNCATE ON public.native_session_custody_events
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_native_session_custody_events_guard();

ALTER TABLE public.native_session_custody_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.native_session_custody_events FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.native_session_custody_events TO service_role;

-- Service-only table: the deny-direct policy is the same defence-in-depth shape
-- as native_session_revocations, behind the absent grant above.
CREATE POLICY native_session_custody_events_deny_direct ON public.native_session_custody_events
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
