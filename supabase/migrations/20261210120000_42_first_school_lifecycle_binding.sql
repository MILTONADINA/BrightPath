-- ADR-007 Amendment 4 point 7 / P2: first-school provisioning spends its
-- operation-bound PLATFORM_TENANT_LIFECYCLE elevation with the aggregate.
-- Existing lifecycle elevations remain unbound and cannot provision. A bound
-- lifecycle elevation cannot satisfy the general lifecycle verifier.
-- RLS and every other purpose's binding contract remain unchanged.
BEGIN;

ALTER TABLE public.session_elevations
  DROP CONSTRAINT session_elevations_release_control_bound;
ALTER TABLE public.session_elevations
  ADD CONSTRAINT session_elevations_release_control_bound CHECK (
    CASE
      WHEN purpose = 'PLATFORM_RELEASE_CONTROL'
        OR (purpose = 'PLATFORM_TENANT_LIFECYCLE'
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

-- The existing immutability trigger and consumed-is-revoked CHECK cover both.
COMMIT;

-- Forward recovery: keep this additive CHECK and deploy the refusing application
-- path, then revoke bound lifecycle elevations in a reviewed forward migration.
-- Never rewrite a binding, unconsume a spent elevation or reuse its intent.
-- Restoring the old narrower CHECK is blocked by every bound lifecycle row,
-- including revoked rows. Any reversal that removes those rows needs a separate
-- retention review and an export first; this migration authorizes no deletion.
