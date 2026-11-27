-- Feature 42 FR-009 / FR-010 / US-42.4 (BP-SESSION-ELEVATE-001, LB-06-F08):
-- purpose-bound elevation after a fresh password + TOTP ceremony.
-- One active elevation per (tenant, principal, session, purpose); it is bound
-- to the session generation and the factor version, so rotation or factor
-- change can never reuse it. Backend-only (service_role); client roles are
-- denied explicitly. No session_reauth_proofs data is changed.
BEGIN;

CREATE TABLE public.session_elevations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_id text NOT NULL CHECK (char_length(session_id) BETWEEN 1 AND 200),
  session_generation integer NOT NULL CHECK (session_generation >= 0),
  purpose text NOT NULL CHECK (purpose IN ('ROLE_GRANT', 'FACTOR_CHANGE', 'TENANT_LIFECYCLE')),
  factor_id text NOT NULL CHECK (char_length(factor_id) BETWEEN 1 AND 200),
  factor_version integer NOT NULL CHECK (factor_version >= 0),
  method text NOT NULL CHECK (method = 'PASSWORD_TOTP'),
  granted_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK (expires_at > granted_at AND expires_at <= granted_at + interval '15 minutes')
);

CREATE UNIQUE INDEX session_elevations_one_active
  ON public.session_elevations (tenant_id, user_id, session_id, purpose)
  WHERE revoked_at IS NULL;
CREATE INDEX idx_session_elevations_principal_active
  ON public.session_elevations (tenant_id, user_id)
  WHERE revoked_at IS NULL;

ALTER TABLE public.session_elevations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.session_elevations FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.session_elevations TO service_role;

DROP POLICY IF EXISTS session_elevations_deny_direct ON public.session_elevations;
CREATE POLICY session_elevations_deny_direct ON public.session_elevations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
