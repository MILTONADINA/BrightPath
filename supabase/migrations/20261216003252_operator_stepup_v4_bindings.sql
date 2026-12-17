-- ADR-007 Amendment 7: exact v4 pre-profile cohort/invitation elevation storage.
-- Additive CHECK extension only. RLS, grants and immutable custody stay unchanged.
-- Restore path: forward-only; deploy the refusing application path rather than
-- narrowing CHECKs over existing bound rows. No row deletion is authorized.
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
    (operation = 'control-plane:platform.tenant.provision' AND purpose = 'PLATFORM_TENANT_LIFECYCLE') OR
    (operation = 'identity.platform_administrator.invitation_issue' AND purpose = 'PLATFORM_ROLE_GRANT') OR
    (operation IN (
      'control-plane:release-authority.admit-artifact',
      'control-plane:release-authority.admit-profile',
      'control-plane:release-authority.transition',
      'control-plane:release-authority.recover',
      'control-plane:release-authority.lookup',
      'control-plane:release-authority.change-cohort'
    ) AND purpose = 'PLATFORM_RELEASE_CONTROL')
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
