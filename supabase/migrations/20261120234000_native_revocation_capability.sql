-- ADR-012 F10: no provider credentials are retained; only a random capability digest.
--
-- Restore path: forward-only. The table holds no credential (a SHA-256 of a
-- single-use capability) and no provider session secret; a rollback is a new
-- migration that drops it, or re-issues capabilities through a fresh bind.
--
-- CLAUDE.md rule 5 scope declaration: this is a tenant-scoped transactional
-- table whose tenant_id is nullable for exactly one reason — its parent
-- public.user_sessions.tenant_id is nullable, because a platform actor's
-- provider session carries no tenant (server-derived, never request-supplied).
-- Scope is server-derived: NestJS reads (user_id, tenant_id, provider session
-- id) from the verified native JWT and binds every statement to all three; no
-- request body field can name them. anon and authenticated have no grant and a
-- constant-deny policy, so RLS protects any role that does not bypass it;
-- service_role (the backend) is the only writer.
CREATE TABLE public.native_session_revocations (
  session_id uuid PRIMARY KEY REFERENCES public.user_sessions(id) ON DELETE CASCADE,
  tenant_id uuid REFERENCES public.tenants(id),
  user_id uuid NOT NULL,
  provider_session_id text NOT NULL,
  capability_hash text NOT NULL CHECK (capability_hash ~ '^[0-9a-f]{64}$'),
  consumed_at timestamptz,
  provider_pending boolean NOT NULL DEFAULT true
);
ALTER TABLE public.native_session_revocations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.native_session_revocations FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.native_session_revocations TO service_role;
-- Service-only table: the deny-direct policy is the same defence-in-depth shape
-- other service-only tables use (INV-TENANCY-010 requires a policy, not just
-- RLS), behind the absent grant above.
DROP POLICY IF EXISTS native_session_revocations_deny_direct ON public.native_session_revocations;
CREATE POLICY native_session_revocations_deny_direct ON public.native_session_revocations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
-- Tenant access path: every backend statement filters on the derived tenant too.
CREATE INDEX native_session_revocations_tenant_idx
  ON public.native_session_revocations (tenant_id, user_id);
COMMENT ON TABLE public.native_session_revocations IS
  'Native tenant sessions (nullable tenant only for server-derived global actors). Service-only; SHA-256 capability hashes retained for terminal acknowledgement, never credentials.';
