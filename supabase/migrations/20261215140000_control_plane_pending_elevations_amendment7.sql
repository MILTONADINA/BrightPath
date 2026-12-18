-- ADR-007 Amendment 7 (draft, owner signature pending) / INV-SEC-265: storage
-- for the two operation-bound control-plane prerequisites the application
-- already admits in CONTROL_PLANE_V4_PREREQUISITE_BINDINGS
-- (backend/src/release-authority/boot-policy-v4.helper.ts):
--   control-plane:release-authority.change-cohort       -> PLATFORM_RELEASE_CONTROL
--   identity.platform_administrator.invitation_issue    -> PLATFORM_ROLE_GRANT
-- Without this migration PostgreSQL refuses both pending rows
-- (control_plane_pending_elevations_operation_check) and the bound
-- PLATFORM_ROLE_GRANT elevation (session_elevations_release_control_bound).
--
-- Additive only: every row the previous CHECKs admitted is still admitted.
-- Each operation keeps exactly one purpose; an unbound PLATFORM_ROLE_GRANT
-- elevation stays valid with no binding, as unbound lifecycle rows do; a
-- partly bound row is refused. RLS, grants, the deny-direct policy and the
-- immutability and consumed-is-revoked rules are unchanged.
BEGIN;

ALTER TABLE public.control_plane_pending_elevations
  DROP CONSTRAINT control_plane_pending_elevations_operation_check,
  DROP CONSTRAINT control_plane_pending_elevations_check;
ALTER TABLE public.control_plane_pending_elevations
  ADD CONSTRAINT control_plane_pending_elevations_operation_check CHECK (operation IN (
    'control-plane:release-authority.admit-artifact',
    'control-plane:release-authority.admit-profile',
    'control-plane:release-authority.transition',
    'control-plane:release-authority.recover',
    'control-plane:release-authority.lookup',
    'control-plane:platform.tenant.provision',
    'control-plane:release-authority.change-cohort',
    'identity.platform_administrator.invitation_issue'
  )),
  ADD CONSTRAINT control_plane_pending_elevations_check CHECK (
    (operation = 'control-plane:platform.tenant.provision'
      AND purpose = 'PLATFORM_TENANT_LIFECYCLE')
    OR (operation = 'identity.platform_administrator.invitation_issue'
      AND purpose = 'PLATFORM_ROLE_GRANT')
    OR (operation NOT IN ('control-plane:platform.tenant.provision',
                          'identity.platform_administrator.invitation_issue')
      AND purpose = 'PLATFORM_RELEASE_CONTROL')
  );

ALTER TABLE public.session_elevations
  DROP CONSTRAINT session_elevations_release_control_bound;
ALTER TABLE public.session_elevations
  ADD CONSTRAINT session_elevations_release_control_bound CHECK (
    CASE
      WHEN purpose = 'PLATFORM_RELEASE_CONTROL'
        OR (purpose IN ('PLATFORM_TENANT_LIFECYCLE', 'PLATFORM_ROLE_GRANT')
          AND (bound_idempotency_key IS NOT NULL OR bound_evidence_digest IS NOT NULL))
      THEN bound_idempotency_key IS NOT NULL
        AND bound_evidence_digest IS NOT NULL
        AND bound_idempotency_key ~ '^sha256:[0-9a-f]{64}$'
        AND bound_evidence_digest ~ '^sha256:[0-9a-f]{64}$'
      ELSE bound_idempotency_key IS NULL
        AND bound_evidence_digest IS NULL
        AND consumed_at IS NULL
    END
  );

COMMIT;

-- Forward recovery: keep these additive CHECKs and deploy the refusing
-- application path, then revoke bound PLATFORM_ROLE_GRANT elevations and
-- expire the two new pending operations in a reviewed forward migration.
-- Restoring the narrower CHECKs is blocked by any row using the new values;
-- removing such rows needs a separate retention review and an export first.
-- This migration authorizes no deletion.
