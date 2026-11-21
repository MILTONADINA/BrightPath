-- ADR-012 F10: no provider credentials are retained; only a random capability digest.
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
COMMENT ON TABLE public.native_session_revocations IS
  'Native tenant sessions (nullable tenant only for server-derived global actors). Service-only; SHA-256 capability hashes retained for terminal acknowledgement, never credentials.';
