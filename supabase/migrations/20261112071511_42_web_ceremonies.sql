-- Target file: supabase/migrations/20261112071511_42_web_ceremonies.sql
-- Feature 42 FR-001 / FR-006 / FR-010 / FR-014 / US-42.1 (ADR-005 Decision 1):
-- durable state for the NestJS-mediated browser ceremonies.
--
-- Scope classes (no tenant_id, declared closed catalogue classes; every row's
-- scope is the server-resolved auth.users id, never caller input; reviewed
-- with the feature 42 authorization contract):
--   PRE_PRINCIPAL_IDENTITY_CEREMONY: bff_ceremony_links, bff_ceremony_attempts,
--     bff_ceremony_failures. They exist before any tenant principal is
--     resolved (recovery/setup links, anonymous provider attempts, identity
--     verification budget) and grant no business authority.
--   IDENTITY_CREDENTIAL: mfa_factor_bindings. A TOTP factor belongs to the
--     auth identity, not a tenant; enrolment_tenant_id records the session
--     scope used for the swap check only.
-- Backend-only (service_role). anon/authenticated are denied explicitly.
-- Static per-table RLS; no DO blocks, no dynamic SQL.
BEGIN;

-- Recovery (1800 s) and setup (259200 s) links: single-use, origin-bound,
-- at most 3 claim attempts; only a SHA-256 digest of the token is stored.
CREATE TABLE public.bff_ceremony_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  purpose text NOT NULL CHECK (purpose IN ('RECOVERY', 'SETUP')),
  token_digest text NOT NULL UNIQUE CHECK (token_digest ~ '^[0-9a-f]{64}$'),
  origin text NOT NULL CHECK (char_length(origin) BETWEEN 8 AND 2048),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL,
  claim_attempts integer NOT NULL DEFAULT 0 CHECK (claim_attempts BETWEEN 0 AND 3),
  claim_intent_id uuid,
  claim_lease_until timestamptz,
  consumed_at timestamptz,
  completed_intent_id uuid,
  invalidated_at timestamptz,
  CHECK (expires_at > created_at),
  CHECK (
    (purpose = 'RECOVERY' AND expires_at <= created_at + interval '1800 seconds')
    OR (purpose = 'SETUP' AND expires_at <= created_at + interval '259200 seconds')
  ),
  CHECK ((consumed_at IS NULL) = (completed_intent_id IS NULL)),
  CHECK (consumed_at IS NULL OR completed_intent_id = claim_intent_id)
);
CREATE INDEX bff_ceremony_links_issue_window
  ON public.bff_ceremony_links (user_id, purpose, created_at);
CREATE UNIQUE INDEX bff_ceremony_links_one_live
  ON public.bff_ceremony_links (user_id, purpose)
  WHERE consumed_at IS NULL AND invalidated_at IS NULL;

-- Provider start/callback attempts (OAuth, passkey, magic link, OTP; all
-- disabled by OWNER-IDENTITY-001). Digests only; single-use; 300 s.
CREATE TABLE public.bff_ceremony_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ceremony text NOT NULL CHECK (ceremony IN ('OAUTH', 'PASSKEY', 'MAGIC_LINK', 'OTP')),
  state_digest text NOT NULL UNIQUE CHECK (state_digest ~ '^[0-9a-f]{64}$'),
  verifier_digest text NOT NULL CHECK (verifier_digest ~ '^[0-9a-f]{64}$'),
  redirect_digest text NOT NULL CHECK (redirect_digest ~ '^[0-9a-f]{64}$'),
  origin text NOT NULL CHECK (char_length(origin) BETWEEN 8 AND 2048),
  flight_digest text NOT NULL CHECK (flight_digest ~ '^[0-9a-f]{64}$'),
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'CONSUMED', 'INVALIDATED')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL,
  terminal_at timestamptz,
  terminal_reason text CHECK (terminal_reason IS NULL OR terminal_reason ~ '^[A-Z][A-Z0-9_]{0,63}$'),
  CHECK (expires_at > created_at AND expires_at <= created_at + interval '300 seconds'),
  CHECK ((status = 'PENDING') = (terminal_at IS NULL))
);
-- One in-flight attempt per (ceremony, flight key).
CREATE UNIQUE INDEX bff_ceremony_attempts_one_in_flight
  ON public.bff_ceremony_attempts (ceremony, flight_digest)
  WHERE status = 'PENDING';
CREATE INDEX bff_ceremony_attempts_expiry
  ON public.bff_ceremony_attempts (expires_at);

-- Verification budget: 3 failures per 900 s per principal and purpose.
CREATE TABLE public.bff_ceremony_failures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  purpose text NOT NULL CHECK (purpose IN (
    'MFA_ENROLL', 'MFA_REPLACE',
    'ELEVATE_ROLE_GRANT', 'ELEVATE_FACTOR_CHANGE', 'ELEVATE_TENANT_LIFECYCLE')),
  status text NOT NULL CHECK (status IN ('RESERVED', 'FAILED')),
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX bff_ceremony_failures_window
  ON public.bff_ceremony_failures (user_id, purpose, occurred_at);

-- TOTP factor bindings (provider factor id only; the secret stays with the
-- provider). At most two ACTIVE factors per identity.
CREATE TABLE public.mfa_factor_bindings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  provider_factor_id text NOT NULL CHECK (char_length(provider_factor_id) BETWEEN 1 AND 200),
  status text NOT NULL CHECK (status IN ('PENDING', 'ACTIVE', 'REPLACED', 'ABANDONED')),
  factor_version integer NOT NULL DEFAULT 0 CHECK (factor_version >= 0),
  enrolment_session_id uuid NOT NULL,
  enrolment_generation integer NOT NULL CHECK (enrolment_generation >= 0),
  enrolment_handle_digest text NOT NULL CHECK (char_length(enrolment_handle_digest) BETWEEN 1 AND 200),
  enrolment_tenant_id uuid REFERENCES public.tenants(id) ON DELETE CASCADE,
  replaces_binding_id uuid REFERENCES public.mfa_factor_bindings(id) ON DELETE SET NULL,
  enrol_intent_id uuid,
  last_verified_step bigint CHECK (last_verified_step IS NULL OR last_verified_step >= 0),
  pending_expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  activated_at timestamptz,
  ended_at timestamptz,
  UNIQUE (user_id, provider_factor_id),
  UNIQUE (user_id, enrol_intent_id),
  CHECK (pending_expires_at <= created_at + interval '900 seconds'),
  CHECK (status <> 'ACTIVE' OR (activated_at IS NOT NULL AND ended_at IS NULL))
);
CREATE INDEX idx_mfa_factor_bindings_user_status
  ON public.mfa_factor_bindings (user_id, status);

-- Enforce the two-active-factor ceiling in the database as well.
CREATE OR REPLACE FUNCTION public.mfa_factor_bindings_active_ceiling()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.status = 'ACTIVE' AND (
    SELECT count(*) FROM public.mfa_factor_bindings
    WHERE user_id = NEW.user_id AND status = 'ACTIVE' AND id <> NEW.id
  ) >= 2 THEN
    RAISE EXCEPTION 'mfa factor ceiling' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.mfa_factor_bindings_active_ceiling() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER mfa_factor_bindings_active_ceiling
  BEFORE INSERT OR UPDATE OF status ON public.mfa_factor_bindings
  FOR EACH ROW EXECUTE FUNCTION public.mfa_factor_bindings_active_ceiling();

-- RLS: static, per table.
ALTER TABLE public.bff_ceremony_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bff_ceremony_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bff_ceremony_failures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mfa_factor_bindings ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.bff_ceremony_links FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.bff_ceremony_attempts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.bff_ceremony_failures FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.mfa_factor_bindings FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE ON public.bff_ceremony_links TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.bff_ceremony_attempts TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bff_ceremony_failures TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.mfa_factor_bindings TO service_role;

DROP POLICY IF EXISTS bff_ceremony_links_deny_direct ON public.bff_ceremony_links;
CREATE POLICY bff_ceremony_links_deny_direct ON public.bff_ceremony_links
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS bff_ceremony_attempts_deny_direct ON public.bff_ceremony_attempts;
CREATE POLICY bff_ceremony_attempts_deny_direct ON public.bff_ceremony_attempts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS bff_ceremony_failures_deny_direct ON public.bff_ceremony_failures;
CREATE POLICY bff_ceremony_failures_deny_direct ON public.bff_ceremony_failures
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS mfa_factor_bindings_deny_direct ON public.mfa_factor_bindings;
CREATE POLICY mfa_factor_bindings_deny_direct ON public.mfa_factor_bindings
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
