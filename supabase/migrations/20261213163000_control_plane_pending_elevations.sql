-- ADR-007 Amendment 4 §§6–7 / INV-AUTHZ-131.
-- Closed CONTROL_PLANE prerequisite state, never tenant business data. Scope is
-- the server-authenticated tenant-less BFF session; clients have no table access.
--
-- Scope classes (scripts/check-migration-review.mjs):
--   control_plane_pending_elevations   CONTROL_PLANE  owner: ADR-007 Amendment 4 release-control prerequisite admission; backend service_role only, no client route
--
-- Restore path: additive. Every object in this file is new (one table, its deny-direct policy and grants) and
-- nothing that existed before it changes. Before first use, rollback is DROP TABLE
-- public.control_plane_pending_elevations. After use its rows are transient pending elevations that expire, so
-- forward recovery keeps the table and loses nothing durable.
CREATE TABLE public.control_plane_pending_elevations (
  session_id uuid PRIMARY KEY REFERENCES public.bff_sessions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.bff_session_principals(user_id) ON DELETE CASCADE,
  operation text NOT NULL CHECK (operation IN (
    'control-plane:release-authority.admit-artifact',
    'control-plane:release-authority.admit-profile',
    'control-plane:release-authority.transition',
    'control-plane:release-authority.recover',
    'control-plane:release-authority.lookup',
    'control-plane:platform.tenant.provision'
  )),
  purpose text NOT NULL,
  idempotency_key text NOT NULL CHECK (idempotency_key ~ '^sha256:[0-9a-f]{64}$'),
  evidence_digest text NOT NULL CHECK (evidence_digest ~ '^sha256:[0-9a-f]{64}$'),
  factor_ref uuid NOT NULL,
  expires_at timestamptz NOT NULL,
  completed_at timestamptz,
  CHECK ((operation = 'control-plane:platform.tenant.provision' AND purpose = 'PLATFORM_TENANT_LIFECYCLE') OR
    (operation <> 'control-plane:platform.tenant.provision' AND purpose = 'PLATFORM_RELEASE_CONTROL'))
);
ALTER TABLE public.control_plane_pending_elevations ENABLE ROW LEVEL SECURITY;
-- Deny-direct, as for control_plane_audit_facts: no client role ever reads or writes this table.
CREATE POLICY control_plane_pending_elevations_deny_direct ON public.control_plane_pending_elevations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.control_plane_pending_elevations FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.control_plane_pending_elevations TO service_role;
COMMENT ON TABLE public.control_plane_pending_elevations IS
  'CONTROL_PLANE prerequisite state; exact authenticated BFF session and six operation bindings only; no secrets; backend-only.';
