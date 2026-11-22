-- Slice A: durable store only; no email initiation, funding or caller admission.
-- Scope classes:
--   system_email_issuances SYSTEM_IDENTITY_EMAIL owner: identity platform; exact purpose/source/generation
--   system_email_effects SYSTEM_IDENTITY_EMAIL owner: identity platform; one effect per issuance
--   system_email_audit SYSTEM_IDENTITY_EMAIL owner: identity platform; immutable transition facts
--
-- Restore path: restore all three tables together, preserving issuance uniqueness,
-- effect IDs, provider references and append-only audit. Keep RESERVED and unknown
-- effects quarantined until authorized reconciliation; never regenerate effects.

CREATE TYPE public.system_email_purpose AS ENUM (
  'PASSWORD_RECOVERY_LINK', 'ACCOUNT_SETUP_LINK', 'SIGNUP_RESUME_LINK',
  'SIGNUP_VERIFICATION_CODE', 'ONBOARDING_VERIFICATION_CODE'
);
CREATE TYPE public.system_email_state AS ENUM (
  'RESERVED', 'INDETERMINATE', 'ACCEPTED', 'CONFIRMED', 'FAILED'
);

CREATE TABLE public.system_email_issuances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scope_class text NOT NULL DEFAULT 'SYSTEM_IDENTITY_EMAIL' CHECK (scope_class = 'SYSTEM_IDENTITY_EMAIL'),
  purpose public.system_email_purpose NOT NULL,
  source_id uuid NOT NULL,
  generation integer NOT NULL CHECK (generation >= 0),
  fingerprint text NOT NULL CHECK (fingerprint ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT system_email_issuances_key UNIQUE (purpose, source_id, generation),
  CONSTRAINT system_email_issuances_scope_key UNIQUE (scope_class, purpose, id)
);
CREATE TABLE public.system_email_effects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scope_class text NOT NULL DEFAULT 'SYSTEM_IDENTITY_EMAIL' CHECK (scope_class = 'SYSTEM_IDENTITY_EMAIL'),
  purpose public.system_email_purpose NOT NULL,
  issuance_id uuid NOT NULL UNIQUE,
  state public.system_email_state NOT NULL DEFAULT 'RESERVED',
  provider_reference text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  initiated_at timestamptz,
  reconciled_at timestamptz,
  CONSTRAINT system_email_effects_issuance_fk FOREIGN KEY (scope_class, purpose, issuance_id)
    REFERENCES public.system_email_issuances (scope_class, purpose, id) ON DELETE RESTRICT,
  CONSTRAINT system_email_effects_scope_key UNIQUE (scope_class, purpose, issuance_id, id)
);
CREATE TABLE public.system_email_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scope_class text NOT NULL DEFAULT 'SYSTEM_IDENTITY_EMAIL' CHECK (scope_class = 'SYSTEM_IDENTITY_EMAIL'),
  purpose public.system_email_purpose NOT NULL,
  issuance_id uuid NOT NULL,
  effect_id uuid NOT NULL,
  state public.system_email_state NOT NULL,
  event text NOT NULL CHECK (event IN ('RESERVED', 'INITIATED', 'PROVIDER_REFERENCE', 'OUTCOME')),
  service_principal text NOT NULL CHECK (service_principal = 'system-email-store'),
  catalogue_version text NOT NULL CHECK (catalogue_version = 'ESE-slice-A-v1'),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT system_email_audit_effect_fk FOREIGN KEY (scope_class, purpose, issuance_id, effect_id)
    REFERENCES public.system_email_effects (scope_class, purpose, issuance_id, id) ON DELETE RESTRICT
);
CREATE INDEX system_email_issuances_scope_idx ON public.system_email_issuances (scope_class, purpose, created_at, id);
CREATE INDEX system_email_effects_state_idx ON public.system_email_effects (scope_class, purpose, state, created_at, id);
CREATE INDEX system_email_audit_state_idx ON public.system_email_audit (scope_class, purpose, state, effect_id, created_at);

ALTER TABLE public.system_email_issuances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_email_effects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_email_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.system_email_issuances, public.system_email_effects, public.system_email_audit FROM PUBLIC, anon, authenticated;
-- Remove provider default grants too: append-only history must not be truncatable.
REVOKE ALL ON public.system_email_issuances, public.system_email_effects, public.system_email_audit FROM service_role;
GRANT SELECT, INSERT ON public.system_email_issuances, public.system_email_audit TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.system_email_effects TO service_role;
CREATE POLICY system_email_issuances_service ON public.system_email_issuances FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY system_email_effects_service ON public.system_email_effects FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY system_email_audit_service ON public.system_email_audit FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE FUNCTION public.system_email_refuse_history_mutation() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  RAISE EXCEPTION 'system email history is immutable';
END;
$$;
CREATE TRIGGER system_email_issuances_immutable BEFORE UPDATE OR DELETE ON public.system_email_issuances
FOR EACH ROW EXECUTE FUNCTION public.system_email_refuse_history_mutation();
CREATE TRIGGER system_email_audit_immutable BEFORE UPDATE OR DELETE ON public.system_email_audit
FOR EACH ROW EXECUTE FUNCTION public.system_email_refuse_history_mutation();
