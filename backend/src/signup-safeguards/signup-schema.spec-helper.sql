-- Dormant practice candidate: no route, scheduler or release authority is installed.
-- Platform tables have closed catalogue classes: PRE_PRINCIPAL for registration,
-- continuation, budgets and cost reservations; CONTROL_PLANE for immutable policy,
-- audited operator trial exceptions and audit. Scope is server-derived through
-- SignupIdentityPort / SignupOperatorPort; independent authorization review is
-- required before admission. Registration/claim rows carry tenant_id once bound.
BEGIN;
CREATE SCHEMA signup_safeguards;
REVOKE ALL ON SCHEMA signup_safeguards FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA signup_safeguards TO service_role;

CREATE TABLE signup_safeguards.policies (
  version text PRIMARY KEY CHECK (version ~ '^[a-z0-9-]{1,80}$'),
  data jsonb NOT NULL CHECK (jsonb_typeof(data) = 'object' AND data->>'version' = version),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE signup_safeguards.budgets (
  version text NOT NULL REFERENCES signup_safeguards.policies(version),
  dimension text NOT NULL CHECK (dimension IN ('address','mailbox','device','global')),
  identity_digest text NOT NULL,
  bucket bigint NOT NULL,
  used integer NOT NULL CHECK (used > 0),
  PRIMARY KEY (version, dimension, identity_digest, bucket)
);
CREATE TABLE signup_safeguards.reservations (
  id uuid PRIMARY KEY,
  fingerprint text NOT NULL,
  policy_version text NOT NULL REFERENCES signup_safeguards.policies(version),
  mailbox_digest text NOT NULL,
  purpose text NOT NULL CHECK (purpose IN ('registration','continuation')),
  expires_at timestamptz NOT NULL,
  continuation_requested boolean NOT NULL DEFAULT false
);
CREATE TABLE signup_safeguards.registrations (
  id uuid PRIMARY KEY,
  mailbox_digest text NOT NULL,
  policy_version text NOT NULL REFERENCES signup_safeguards.policies(version),
  reservation_id uuid NOT NULL UNIQUE REFERENCES signup_safeguards.reservations(id),
  subject_id uuid,
  tenant_id uuid REFERENCES public.tenants(id),
  school_id uuid REFERENCES public.schools(id),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','expired')),
  step text NOT NULL DEFAULT 'confirm_email'
    CHECK (step IN ('confirm_email','school_details','quote','payment_pending','complete')),
  checkpoint jsonb NOT NULL DEFAULT '{"quoteRef":null,"paymentAttemptRef":null}'::jsonb
    CHECK (jsonb_typeof(checkpoint) = 'object'),
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  expires_at timestamptz NOT NULL,
  CHECK ((tenant_id IS NULL) = (school_id IS NULL)),
  CHECK (tenant_id IS NULL OR subject_id IS NOT NULL),
  UNIQUE (id, tenant_id, school_id, mailbox_digest)
);
CREATE UNIQUE INDEX signup_pending_mailbox ON signup_safeguards.registrations(mailbox_digest)
  WHERE status = 'pending' AND step <> 'complete';
CREATE INDEX signup_expiry_batch ON signup_safeguards.registrations(expires_at, id)
  WHERE status = 'pending' AND tenant_id IS NULL AND school_id IS NULL;
CREATE TABLE signup_safeguards.continuations (
  id uuid PRIMARY KEY REFERENCES signup_safeguards.reservations(id),
  registration_id uuid NOT NULL REFERENCES signup_safeguards.registrations(id),
  digest text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  invalidated_at timestamptz
);
CREATE INDEX signup_continuation_registration ON signup_safeguards.continuations(registration_id);
CREATE TABLE signup_safeguards.trial_decisions (
  id uuid PRIMARY KEY,
  school_digest text NOT NULL,
  mailbox_digest text NOT NULL,
  actor_id uuid NOT NULL,
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  consumed_at timestamptz
);
CREATE TABLE signup_safeguards.trial_claims (
  id uuid PRIMARY KEY,
  registration_id uuid NOT NULL,
  tenant_id uuid NOT NULL,
  school_id uuid NOT NULL,
  school_digest text NOT NULL,
  mailbox_digest text NOT NULL,
  policy_version text NOT NULL REFERENCES signup_safeguards.policies(version),
  sms_allowance integer NOT NULL CHECK (sms_allowance >= 0),
  sms_used integer NOT NULL DEFAULT 0 CHECK (sms_used BETWEEN 0 AND sms_allowance),
  decision_id uuid UNIQUE REFERENCES signup_safeguards.trial_decisions(id),
  FOREIGN KEY (registration_id, tenant_id, school_id, mailbox_digest)
    REFERENCES signup_safeguards.registrations(id, tenant_id, school_id, mailbox_digest)
);
CREATE INDEX signup_trial_school ON signup_safeguards.trial_claims(school_digest);
CREATE INDEX signup_trial_mailbox ON signup_safeguards.trial_claims(mailbox_digest);
CREATE TABLE signup_safeguards.sms_spends (
  id uuid PRIMARY KEY,
  claim_id uuid NOT NULL REFERENCES signup_safeguards.trial_claims(id),
  amount integer NOT NULL CHECK (amount > 0)
);
CREATE TABLE signup_safeguards.audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  action text NOT NULL,
  registration_id uuid REFERENCES signup_safeguards.registrations(id),
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE FUNCTION signup_safeguards.immutable_record() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN RAISE EXCEPTION 'SIGNUP_HISTORY_IMMUTABLE'; END;
$$;
CREATE TRIGGER signup_policy_immutable BEFORE UPDATE OR DELETE OR TRUNCATE
  ON signup_safeguards.policies FOR EACH STATEMENT
  EXECUTE FUNCTION signup_safeguards.immutable_record();
CREATE TRIGGER signup_audit_immutable BEFORE UPDATE OR DELETE OR TRUNCATE
  ON signup_safeguards.audit FOR EACH STATEMENT
  EXECUTE FUNCTION signup_safeguards.immutable_record();
CREATE FUNCTION signup_safeguards.check_school_binding() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF NEW.school_id IS NOT NULL THEN
    PERFORM 1 FROM public.schools WHERE id = NEW.school_id AND tenant_id = NEW.tenant_id FOR KEY SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'SIGNUP_SCHOOL_BINDING_CONFLICT'; END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER signup_school_binding BEFORE INSERT OR UPDATE OF tenant_id, school_id
  ON signup_safeguards.registrations FOR EACH ROW
  EXECUTE FUNCTION signup_safeguards.check_school_binding();
CREATE FUNCTION signup_safeguards.check_trial_eligibility() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(22133003);
  IF EXISTS (SELECT 1 FROM signup_safeguards.trial_claims
      WHERE school_digest = NEW.school_digest OR mailbox_digest = NEW.mailbox_digest) THEN
    IF NOT EXISTS (SELECT 1 FROM signup_safeguards.trial_decisions
        WHERE id = NEW.decision_id AND school_digest = NEW.school_digest
          AND mailbox_digest = NEW.mailbox_digest AND consumed_at IS NOT NULL) THEN
      RAISE EXCEPTION 'SIGNUP_SECOND_TRIAL_DECISION_REQUIRED';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER signup_trial_eligibility BEFORE INSERT ON signup_safeguards.trial_claims
  FOR EACH ROW EXECUTE FUNCTION signup_safeguards.check_trial_eligibility();

DO $$ DECLARE item text; BEGIN
  FOREACH item IN ARRAY ARRAY['policies','budgets','reservations','registrations',
    'continuations','trial_decisions','trial_claims','sms_spends','audit'] LOOP
    EXECUTE format('ALTER TABLE signup_safeguards.%I ENABLE ROW LEVEL SECURITY', item);
    EXECUTE format('REVOKE ALL ON signup_safeguards.%I FROM PUBLIC, anon, authenticated, service_role', item);
    EXECUTE format('GRANT SELECT, INSERT ON signup_safeguards.%I TO service_role', item);
  END LOOP;
END $$;
GRANT UPDATE ON signup_safeguards.budgets, signup_safeguards.reservations,
  signup_safeguards.registrations, signup_safeguards.continuations,
  signup_safeguards.trial_decisions, signup_safeguards.trial_claims TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA signup_safeguards TO service_role;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA signup_safeguards FROM PUBLIC, anon, authenticated;
COMMIT;
