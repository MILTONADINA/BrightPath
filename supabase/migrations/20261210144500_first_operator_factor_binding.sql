-- INV-AUTHZ-151 / ADR-007 Amendment 4 section 9.
-- IDENTITY_CONTROL_PLANE: existing mfa_factor_bindings; no RLS or privilege change.
-- Bootstrap has no browser enrolment session, handle, tenant, intent or expiry.
-- Rollback: forward migration only, after retiring bootstrap bindings; never fabricate enrolment custody.
BEGIN;
ALTER TABLE public.mfa_factor_bindings
  ADD COLUMN provenance text NOT NULL DEFAULT 'BROWSER_ENROLMENT',
  ALTER COLUMN enrolment_session_id DROP NOT NULL,
  ALTER COLUMN enrolment_generation DROP NOT NULL,
  ALTER COLUMN enrolment_handle_digest DROP NOT NULL,
  ALTER COLUMN pending_expires_at DROP NOT NULL;
ALTER TABLE public.mfa_factor_bindings ADD CONSTRAINT mfa_factor_bindings_provenance_shape CHECK (
  (provenance = 'BROWSER_ENROLMENT'
    AND enrolment_session_id IS NOT NULL
    AND enrolment_generation IS NOT NULL
    AND enrolment_handle_digest IS NOT NULL
    AND pending_expires_at IS NOT NULL)
  OR
  (provenance = 'BOOTSTRAP'
    AND status IN ('ACTIVE', 'REPLACED', 'ABANDONED')
    AND activated_at IS NOT NULL
    AND enrolment_session_id IS NULL
    AND enrolment_generation IS NULL
    AND enrolment_handle_digest IS NULL
    AND enrolment_tenant_id IS NULL
    AND enrol_intent_id IS NULL
    AND replaces_binding_id IS NULL
    AND pending_expires_at IS NULL)
);
-- One bootstrap provenance row per target, including after retirement.
CREATE UNIQUE INDEX mfa_factor_bindings_one_bootstrap
  ON public.mfa_factor_bindings (provenance) WHERE provenance = 'BOOTSTRAP';
COMMIT;
