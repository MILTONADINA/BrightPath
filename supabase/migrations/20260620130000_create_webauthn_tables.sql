-- Migration: WebAuthn / passkey storage (challenges + registered credentials).
--
-- Problem: the entire WebAuthn edge-function cluster
--   * webauthn-register      (issues a registration challenge)
--   * webauthn-verify        (verifies attestation, stores the credential)
--   * webauthn-authenticate  (issues an authentication challenge)
--   * webauthn-verify-auth   (verifies the assertion signature, advances counter)
-- reads and writes two tables — `webauthn_challenges` and `webauthn_credentials` —
-- that NO migration ever created. `grep -rln webauthn supabase/migrations` = 0.
-- Consequently the first write in webauthn-register
--   supabase.from("webauthn_challenges").upsert({...})
-- failed at PostgREST (relation does not exist), the function's catch block
-- returned HTTP 500 "Failed to generate registration options", and the
-- onboarding "Set Up Passkey" step (IdentityStep.tsx -> registerPasskey()) could
-- never succeed. Passkey login was dead end-to-end for the same reason.
--
-- Solution: create both tables with the exact column shapes the four functions
-- expect, with RLS enabled and tenant/user scoping.
--
-- Column contract (derived from the edge functions):
--   webauthn_challenges
--     user_id        — uuid; for the discoverable-auth pre-login path
--                      webauthn-authenticate inserts a RANDOM uuid (no profile
--                      row yet), so this column is intentionally NOT a FK.
--     challenge      — base64url server-issued challenge.
--     type           — 'registration' | 'authentication'.
--     expires_at     — 5-minute TTL; verifiers reject expired rows.
--     temp_challenge — true for the discoverable (email-less) auth path.
--   PRIMARY KEY (user_id, type): the register/authenticate handlers call
--     `.upsert(...)` WITHOUT an explicit onConflict, so supabase-js targets the
--     primary key. (user_id, type) makes re-clicking "Set Up Passkey"
--     idempotent and makes the verifiers' `.eq(user_id).eq(type).single()`
--     unambiguous.
--
--   webauthn_credentials
--     user_id        — uuid FK -> profiles(id); owner of the passkey.
--     credential_id  — base64url credential id (unique; looked up at auth time).
--     public_key     — base64url attestationObject; the auth handler extracts
--                      the COSE key from it to verify assertion signatures.
--     name           — user-facing label ("Passkey").
--     counter        — authenticator signCount, for clone/replay detection.
--     transports     — optional authenticator transport hints.
--     tenant_id      — tenant scope (nullable: the first owner registers a
--                      passkey before a tenant exists).
--     created_at / last_used_at — audit timestamps.
--
-- RLS posture: webauthn-register and webauthn-verify build their Supabase client
-- with the CALLER's Authorization header, so RLS applies — owner-scoped policies
-- below confine each user to their own credentials. webauthn-authenticate and
-- webauthn-verify-auth run a service-role client WITHOUT the caller header
-- (the assertion arrives pre-login and is keyed by credential_id across users);
-- the service_role is rolbypassrls so those cross-user reads succeed while the
-- authenticated-role policies keep ordinary clients confined to their own rows.

BEGIN;

-- ---------------------------------------------------------------------------
-- webauthn_challenges
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.webauthn_challenges (
  user_id        uuid        NOT NULL,
  type           text        NOT NULL,
  challenge      text        NOT NULL,
  expires_at     timestamptz NOT NULL,
  temp_challenge boolean     NOT NULL DEFAULT false,
  created_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT webauthn_challenges_pkey PRIMARY KEY (user_id, type),
  CONSTRAINT webauthn_challenges_type_check
    CHECK (type IN ('registration', 'authentication'))
);

-- Expiry sweep hot path (a future cron can DELETE WHERE expires_at < now()).
CREATE INDEX IF NOT EXISTS idx_webauthn_challenges_expires_at
  ON public.webauthn_challenges (expires_at);

-- ---------------------------------------------------------------------------
-- webauthn_credentials
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.webauthn_credentials (
  id            uuid        NOT NULL DEFAULT gen_random_uuid(),
  user_id       uuid        NOT NULL,
  credential_id text        NOT NULL,
  public_key    text        NOT NULL,
  name          text        NOT NULL DEFAULT 'Passkey',
  counter       bigint      NOT NULL DEFAULT 0,
  transports    text[],
  tenant_id     uuid,
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_used_at  timestamptz,
  CONSTRAINT webauthn_credentials_pkey PRIMARY KEY (id),
  CONSTRAINT webauthn_credentials_credential_id_key UNIQUE (credential_id),
  CONSTRAINT webauthn_credentials_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES public.profiles (id) ON DELETE CASCADE,
  CONSTRAINT webauthn_credentials_tenant_id_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants (id) ON DELETE CASCADE
);

-- Owner's credential list (excludeCredentials / allowCredentials lookups).
CREATE INDEX IF NOT EXISTS idx_webauthn_credentials_user
  ON public.webauthn_credentials (user_id);

-- ---------------------------------------------------------------------------
-- RLS. auth.uid() wrapped in (SELECT ...) so it evaluates once per query
-- (matches 20260504250000_wrap_auth_calls_in_rls_policies.sql). The
-- service_role used by the pre-login auth handlers bypasses RLS (rolbypassrls),
-- so these policies only constrain ordinary authenticated clients.
-- ---------------------------------------------------------------------------

ALTER TABLE public.webauthn_challenges  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webauthn_credentials ENABLE ROW LEVEL SECURITY;

-- Challenges: a user may only see/insert/replace their own (user_id = auth.uid()).
DROP POLICY IF EXISTS webauthn_challenges_select_own ON public.webauthn_challenges;
CREATE POLICY webauthn_challenges_select_own ON public.webauthn_challenges
  FOR SELECT TO public
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS webauthn_challenges_insert_own ON public.webauthn_challenges;
CREATE POLICY webauthn_challenges_insert_own ON public.webauthn_challenges
  FOR INSERT TO public
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS webauthn_challenges_update_own ON public.webauthn_challenges;
CREATE POLICY webauthn_challenges_update_own ON public.webauthn_challenges
  FOR UPDATE TO public
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS webauthn_challenges_delete_own ON public.webauthn_challenges;
CREATE POLICY webauthn_challenges_delete_own ON public.webauthn_challenges
  FOR DELETE TO public
  USING (user_id = (SELECT auth.uid()));

-- Credentials: a user may only see/insert/delete their own. Counter updates at
-- authentication time run under the rolbypassrls service_role, so no client
-- UPDATE policy is granted.
DROP POLICY IF EXISTS webauthn_credentials_select_own ON public.webauthn_credentials;
CREATE POLICY webauthn_credentials_select_own ON public.webauthn_credentials
  FOR SELECT TO public
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS webauthn_credentials_insert_own ON public.webauthn_credentials;
CREATE POLICY webauthn_credentials_insert_own ON public.webauthn_credentials
  FOR INSERT TO public
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS webauthn_credentials_delete_own ON public.webauthn_credentials;
CREATE POLICY webauthn_credentials_delete_own ON public.webauthn_credentials
  FOR DELETE TO public
  USING (user_id = (SELECT auth.uid()));

-- ---------------------------------------------------------------------------
-- Grants: PostgREST exposes the tables to the authenticated role for the
-- caller-scoped register/verify flows; RLS above still confines each role to
-- its own rows. The pre-login authenticate/verify-auth handlers use the
-- service_role, which has full access independent of these grants.
-- ---------------------------------------------------------------------------

GRANT SELECT, INSERT, UPDATE, DELETE ON public.webauthn_challenges  TO authenticated;
GRANT SELECT, INSERT, DELETE         ON public.webauthn_credentials TO authenticated;

COMMIT;
