-- ADR-012 F18 follow-up (threat T11): actor classes for a native-bound session
-- that is ended outside the native routes.
--
-- The verification of 2026-11-28
-- (docs/evidence/native/adr-012-f18-verification-20261128.md) found that the
-- security console routes POST security/sessions/:userId/delete (tenant
-- administrators) and DELETE security/sessions/:sessionId (self-service), and
-- the bulk session-ending paths beside them, end the same user_sessions row a
-- native bind writes without a custody row. Those rows are now written by
-- backend/src/auth/native-custody-session-end.helper.ts in the transaction that
-- ends the session. They need two more actor classes:
--
--   TENANT_ADMINISTRATOR  a tenant administrator ended another user's session
--                         through an administrative route;
--   SERVER_POLICY         the server ended the session as the effect of another
--                         authorized action (account lockout, factor removal,
--                         principal exit fence, de-provisioning, offboarding,
--                         erasure, contact change, elevation revoke).
--
-- The user's own self-service revoke keeps the existing SESSION_OWNER class:
-- it is the class the portal own-device revoke already writes for the same
-- actor, and a second name for one actor would make the closed set ambiguous.
--
-- What this file changes: it replaces the closed actor CHECK with a strictly
-- larger closed list (every value admitted before is still admitted, nothing
-- else is added) and adds one tightening CHECK: the two new classes may only
-- record an ACCEPTED DEVICE_SESSION_REVOKE. Nothing else is altered: the table
-- stays append-only (the UPDATE/DELETE row trigger and the TRUNCATE statement
-- trigger are untouched), RLS stays enabled with its constant-deny policy, the
-- grants stay service_role SELECT and INSERT only, and the tenant scope
-- declaration of 20261128171000 is unchanged (tenant_id is the ended session's
-- own tenant, read from the row, never from a request field).
--
-- history: native_session_custody_events=audit
--
-- Restore path: forward recovery. A new migration replaces
-- native_session_custody_events_actor_check with the four-value list of
-- 20261128171000 and removes native_session_custody_events_admin_actor_check.
-- That replacement fails while any row carries TENANT_ADMINISTRATOR or
-- SERVER_POLICY, and those rows cannot be removed (the table is append-only),
-- so the backend writers must be reverted first and the restore is only
-- possible before such a row exists.

BEGIN;

ALTER TABLE public.native_session_custody_events
  DROP CONSTRAINT native_session_custody_events_actor_check,
  ADD CONSTRAINT native_session_custody_events_actor_check CHECK (
    actor_class IN (
      'NATIVE_SESSION_HOLDER', 'CAPABILITY_PRESENTER', 'SESSION_OWNER', 'IDENTITY_PROVIDER',
      'TENANT_ADMINISTRATOR', 'SERVER_POLICY'
    )
  ),
  -- An administrator or a server policy only ever ends a session: neither
  -- binds, logs out, presents a capability or answers for the provider, and
  -- neither has a rejected, replayed or indeterminate outcome to record.
  ADD CONSTRAINT native_session_custody_events_admin_actor_check CHECK (
    actor_class NOT IN ('TENANT_ADMINISTRATOR', 'SERVER_POLICY')
    OR (event = 'DEVICE_SESSION_REVOKE' AND outcome = 'ACCEPTED')
  );

COMMIT;
