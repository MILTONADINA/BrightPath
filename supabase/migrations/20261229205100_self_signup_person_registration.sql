-- Practice-only candidate. These are platform-level PRE_PRINCIPAL/PUBLICATION
-- ceremony records, NOT tenant data. Scope derives from a server-reserved subject
-- and challenge; no tenant/school/grant authority is stored or created here.
-- New catalogue operations and independent authorization review are still required
-- for admission. Nothing in this migration enables a release operation.
-- Forward recovery: a wrong policy is superseded by inserting a new version.
-- Scope classes:
--   self_signup_policies       CONTROL_PLANE owner: platform sign-up policy
--   self_signup_registrations  PROVISIONING owner: self sign-up person ceremony
--   self_signup_budgets        PROVISIONING owner: self sign-up abuse controls
BEGIN;

CREATE TABLE public.self_signup_policies (
  version text PRIMARY KEY,
  challenge_ttl_seconds integer NOT NULL CHECK (challenge_ttl_seconds BETWEEN 60 AND 3600),
  registration_ttl_seconds integer NOT NULL CHECK (registration_ttl_seconds BETWEEN 600 AND 604800),
  attempt_limit integer NOT NULL CHECK (attempt_limit BETWEEN 1 AND 10),
  resend_cooldown_seconds integer NOT NULL CHECK (resend_cooldown_seconds BETWEEN 1 AND 3600),
  window_seconds integer NOT NULL CHECK (window_seconds BETWEEN 60 AND 86400),
  register_address integer NOT NULL CHECK (register_address > 0),
  register_mailbox integer NOT NULL CHECK (register_mailbox > 0),
  register_global integer NOT NULL CHECK (register_global > 0),
  confirm_address integer NOT NULL CHECK (confirm_address > 0),
  confirm_mailbox integer NOT NULL CHECK (confirm_mailbox > 0),
  confirm_global integer NOT NULL CHECK (confirm_global > 0),
  CHECK (challenge_ttl_seconds <= registration_ttl_seconds)
);
-- Provisional practice defaults, not a capacity or production security claim.
INSERT INTO public.self_signup_policies VALUES
  ('practice-v1', 600, 86400, 3, 60, 3600, 20, 3, 500, 60, 15, 2000);
CREATE FUNCTION public.self_signup_policy_immutable() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'SELF_SIGNUP_POLICY_IMMUTABLE';
END;
$$;
CREATE TRIGGER self_signup_policy_immutable BEFORE UPDATE OR DELETE OR TRUNCATE
  ON public.self_signup_policies FOR EACH STATEMENT
  EXECUTE FUNCTION public.self_signup_policy_immutable();

CREATE TABLE public.self_signup_registrations (
  id uuid PRIMARY KEY,
  email text NOT NULL UNIQUE CHECK (email = lower(btrim(email)) AND length(email) BETWEEN 3 AND 320),
  subject_id uuid NOT NULL UNIQUE,
  state text NOT NULL DEFAULT 'creating' CHECK (state IN ('creating', 'pending', 'confirming', 'confirmed')),
  policy_version text NOT NULL REFERENCES public.self_signup_policies(version),
  expires_at timestamptz NOT NULL,
  challenge_id uuid UNIQUE,
  code_digest text CHECK (code_digest ~ '^[a-f0-9]{64}$'),
  code_expires_at timestamptz,
  issued_at timestamptz,
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0 AND attempts <= 10),
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK (expires_at > created_at),
  CHECK ((challenge_id IS NULL AND code_digest IS NULL AND code_expires_at IS NULL AND issued_at IS NULL)
    OR (challenge_id IS NOT NULL AND code_digest IS NOT NULL AND code_expires_at IS NOT NULL AND issued_at IS NOT NULL)),
  CHECK (code_expires_at IS NULL OR code_expires_at <= expires_at),
  CHECK ((state = 'confirmed') = (verified_at IS NOT NULL)),
  CHECK (state NOT IN ('pending', 'confirming', 'confirmed') OR challenge_id IS NOT NULL)
);
COMMENT ON TABLE public.self_signup_registrations IS
  'PRE_PRINCIPAL/PUBLICATION platform ceremony, server-owned subject reservation; no tenant or school access';
CREATE TABLE public.self_signup_budgets (
  action text NOT NULL CHECK (action IN ('register', 'confirm')),
  dimension text NOT NULL CHECK (dimension IN ('address', 'mailbox', 'global')),
  subject_digest text NOT NULL CHECK (subject_digest ~ '^[a-f0-9]{64}$'),
  window_start timestamptz NOT NULL,
  count integer NOT NULL CHECK (count > 0),
  PRIMARY KEY (action, dimension, subject_digest, window_start)
);
COMMENT ON TABLE public.self_signup_budgets IS
  'PRE_PRINCIPAL/PUBLICATION platform abuse counters; keyed identifiers, never raw addresses or mailbox data';
COMMENT ON TABLE public.self_signup_policies IS
  'PRE_PRINCIPAL/PUBLICATION platform versioned practice policy; versions are append-only';
ALTER TABLE public.self_signup_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.self_signup_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.self_signup_budgets ENABLE ROW LEVEL SECURITY;
CREATE POLICY self_signup_policies_deny_direct ON public.self_signup_policies
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY self_signup_registrations_deny_direct ON public.self_signup_registrations
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY self_signup_budgets_deny_direct ON public.self_signup_budgets
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.self_signup_policies, public.self_signup_registrations, public.self_signup_budgets
  FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.self_signup_policies TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.self_signup_registrations, public.self_signup_budgets TO service_role;
REVOKE ALL ON FUNCTION public.self_signup_policy_immutable() FROM PUBLIC, anon, authenticated;
COMMIT;
