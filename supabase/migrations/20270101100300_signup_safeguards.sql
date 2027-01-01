-- Dormant practice candidate: no route, scheduler or release authority is installed.
-- Platform tables have closed catalogue classes: PRE_PRINCIPAL for registration,
-- continuation, budgets and cost reservations; CONTROL_PLANE for immutable policy,
-- audited operator trial exceptions and audit. Scope is server-derived through
-- SignupIdentityPort / SignupOperatorPort; independent authorization review is
-- required before admission. Registration/claim rows carry tenant_id once bound.
-- Every table is in schema public, so each is closed to the browser roles here:
-- row security, a deny-all policy and no grant to PUBLIC, anon or authenticated.
-- Forward recovery: a wrong policy version is superseded by publishing a new one;
-- audit rows are retained; no existing row is rewritten.
-- Scope classes:
--   signup_safeguard_policies         CONTROL_PLANE owner: platform sign-up policy
--   signup_safeguard_budgets          PROVISIONING owner: self sign-up abuse controls
--   signup_safeguard_reservations     PROVISIONING owner: self sign-up abuse controls
--   signup_safeguard_registrations    PROVISIONING owner: self sign-up person ceremony
--   signup_safeguard_continuations    PROVISIONING owner: self sign-up person ceremony
--   signup_safeguard_trial_decisions  CONTROL_PLANE owner: platform operators
--   signup_safeguard_audit            CONTROL_PLANE owner: platform sign-up audit
-- signup_safeguard_trial_claims and signup_safeguard_sms_spends hold one school's
-- rows only and are tenant tables, not a closed class (tenant_id NOT NULL; spends
-- gain theirs in 20270101100400).
BEGIN;

CREATE TABLE public.signup_safeguard_policies (
  version text PRIMARY KEY CHECK (version ~ '^[a-z0-9-]{1,80}$'),
  data jsonb NOT NULL CHECK (jsonb_typeof(data) = 'object' AND data->>'version' = version),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE public.signup_safeguard_budgets (
  version text NOT NULL REFERENCES public.signup_safeguard_policies(version),
  dimension text NOT NULL CHECK (dimension IN ('address','mailbox','device','global')),
  identity_digest text NOT NULL,
  bucket bigint NOT NULL,
  used integer NOT NULL CHECK (used > 0),
  PRIMARY KEY (version, dimension, identity_digest, bucket)
);
CREATE TABLE public.signup_safeguard_reservations (
  id uuid PRIMARY KEY,
  fingerprint text NOT NULL,
  policy_version text NOT NULL REFERENCES public.signup_safeguard_policies(version),
  mailbox_digest text NOT NULL,
  purpose text NOT NULL CHECK (purpose IN ('registration','continuation')),
  expires_at timestamptz NOT NULL,
  continuation_requested boolean NOT NULL DEFAULT false
);
CREATE TABLE public.signup_safeguard_registrations (
  id uuid PRIMARY KEY,
  mailbox_digest text NOT NULL,
  policy_version text NOT NULL REFERENCES public.signup_safeguard_policies(version),
  reservation_id uuid NOT NULL UNIQUE REFERENCES public.signup_safeguard_reservations(id),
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
CREATE UNIQUE INDEX signup_pending_mailbox ON public.signup_safeguard_registrations(mailbox_digest)
  WHERE status = 'pending' AND step <> 'complete';
CREATE INDEX signup_expiry_batch ON public.signup_safeguard_registrations(expires_at, id)
  WHERE status = 'pending' AND tenant_id IS NULL AND school_id IS NULL;
CREATE TABLE public.signup_safeguard_continuations (
  id uuid PRIMARY KEY REFERENCES public.signup_safeguard_reservations(id),
  registration_id uuid NOT NULL REFERENCES public.signup_safeguard_registrations(id),
  digest text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  invalidated_at timestamptz
);
CREATE INDEX signup_continuation_registration ON public.signup_safeguard_continuations(registration_id);
CREATE TABLE public.signup_safeguard_trial_decisions (
  id uuid PRIMARY KEY,
  school_digest text NOT NULL,
  mailbox_digest text NOT NULL,
  actor_id uuid NOT NULL,
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  consumed_at timestamptz
);
CREATE TABLE public.signup_safeguard_trial_claims (
  id uuid PRIMARY KEY,
  registration_id uuid NOT NULL,
  tenant_id uuid NOT NULL,
  school_id uuid NOT NULL,
  school_digest text NOT NULL,
  mailbox_digest text NOT NULL,
  policy_version text NOT NULL REFERENCES public.signup_safeguard_policies(version),
  sms_allowance integer NOT NULL CHECK (sms_allowance >= 0),
  sms_used integer NOT NULL DEFAULT 0 CHECK (sms_used BETWEEN 0 AND sms_allowance),
  decision_id uuid UNIQUE REFERENCES public.signup_safeguard_trial_decisions(id),
  FOREIGN KEY (registration_id, tenant_id, school_id, mailbox_digest)
    REFERENCES public.signup_safeguard_registrations(id, tenant_id, school_id, mailbox_digest)
);
CREATE INDEX signup_trial_school ON public.signup_safeguard_trial_claims(school_digest);
CREATE INDEX signup_trial_mailbox ON public.signup_safeguard_trial_claims(mailbox_digest);
CREATE TABLE public.signup_safeguard_sms_spends (
  id uuid PRIMARY KEY,
  claim_id uuid NOT NULL REFERENCES public.signup_safeguard_trial_claims(id),
  amount integer NOT NULL CHECK (amount > 0)
);
CREATE TABLE public.signup_safeguard_audit (
  id bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  action text NOT NULL,
  registration_id uuid REFERENCES public.signup_safeguard_registrations(id),
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
-- One registration's history, oldest first.
CREATE INDEX signup_safeguard_audit_registration
  ON public.signup_safeguard_audit(registration_id, created_at);

CREATE FUNCTION public.signup_safeguard_immutable_record() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN RAISE EXCEPTION 'SIGNUP_HISTORY_IMMUTABLE'; END;
$$;
CREATE TRIGGER signup_policy_immutable BEFORE UPDATE OR DELETE OR TRUNCATE
  ON public.signup_safeguard_policies FOR EACH STATEMENT
  EXECUTE FUNCTION public.signup_safeguard_immutable_record();
CREATE TRIGGER signup_audit_immutable BEFORE UPDATE OR DELETE OR TRUNCATE
  ON public.signup_safeguard_audit FOR EACH STATEMENT
  EXECUTE FUNCTION public.signup_safeguard_immutable_record();
CREATE FUNCTION public.signup_safeguard_check_school_binding() RETURNS trigger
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
  ON public.signup_safeguard_registrations FOR EACH ROW
  EXECUTE FUNCTION public.signup_safeguard_check_school_binding();
CREATE FUNCTION public.signup_safeguard_check_trial_eligibility() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(22133003);
  IF EXISTS (SELECT 1 FROM public.signup_safeguard_trial_claims
      WHERE school_digest = NEW.school_digest OR mailbox_digest = NEW.mailbox_digest) THEN
    IF NOT EXISTS (SELECT 1 FROM public.signup_safeguard_trial_decisions
        WHERE id = NEW.decision_id AND school_digest = NEW.school_digest
          AND mailbox_digest = NEW.mailbox_digest AND consumed_at IS NOT NULL) THEN
      RAISE EXCEPTION 'SIGNUP_SECOND_TRIAL_DECISION_REQUIRED';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER signup_trial_eligibility BEFORE INSERT ON public.signup_safeguard_trial_claims
  FOR EACH ROW EXECUTE FUNCTION public.signup_safeguard_check_trial_eligibility();

ALTER TABLE public.signup_safeguard_policies ENABLE ROW LEVEL SECURITY;
CREATE POLICY signup_safeguard_policies_deny_direct ON public.signup_safeguard_policies
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.signup_safeguard_policies FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.signup_safeguard_policies TO service_role;
ALTER TABLE public.signup_safeguard_budgets ENABLE ROW LEVEL SECURITY;
CREATE POLICY signup_safeguard_budgets_deny_direct ON public.signup_safeguard_budgets
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.signup_safeguard_budgets FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.signup_safeguard_budgets TO service_role;
ALTER TABLE public.signup_safeguard_reservations ENABLE ROW LEVEL SECURITY;
CREATE POLICY signup_safeguard_reservations_deny_direct ON public.signup_safeguard_reservations
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.signup_safeguard_reservations FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.signup_safeguard_reservations TO service_role;
ALTER TABLE public.signup_safeguard_registrations ENABLE ROW LEVEL SECURITY;
CREATE POLICY signup_safeguard_registrations_deny_direct ON public.signup_safeguard_registrations
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.signup_safeguard_registrations FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.signup_safeguard_registrations TO service_role;
ALTER TABLE public.signup_safeguard_continuations ENABLE ROW LEVEL SECURITY;
CREATE POLICY signup_safeguard_continuations_deny_direct ON public.signup_safeguard_continuations
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.signup_safeguard_continuations FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.signup_safeguard_continuations TO service_role;
ALTER TABLE public.signup_safeguard_trial_decisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY signup_safeguard_trial_decisions_deny_direct ON public.signup_safeguard_trial_decisions
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.signup_safeguard_trial_decisions FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.signup_safeguard_trial_decisions TO service_role;
ALTER TABLE public.signup_safeguard_trial_claims ENABLE ROW LEVEL SECURITY;
CREATE POLICY signup_safeguard_trial_claims_deny_direct ON public.signup_safeguard_trial_claims
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.signup_safeguard_trial_claims FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.signup_safeguard_trial_claims TO service_role;
ALTER TABLE public.signup_safeguard_sms_spends ENABLE ROW LEVEL SECURITY;
CREATE POLICY signup_safeguard_sms_spends_deny_direct ON public.signup_safeguard_sms_spends
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.signup_safeguard_sms_spends FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.signup_safeguard_sms_spends TO service_role;
ALTER TABLE public.signup_safeguard_audit ENABLE ROW LEVEL SECURITY;
CREATE POLICY signup_safeguard_audit_deny_direct ON public.signup_safeguard_audit
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.signup_safeguard_audit FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.signup_safeguard_audit TO service_role;
GRANT UPDATE ON public.signup_safeguard_budgets, public.signup_safeguard_reservations,
  public.signup_safeguard_registrations, public.signup_safeguard_continuations,
  public.signup_safeguard_trial_decisions, public.signup_safeguard_trial_claims TO service_role;
CREATE INDEX signup_safeguard_registrations_tenant
  ON public.signup_safeguard_registrations(tenant_id);
CREATE INDEX signup_safeguard_trial_claims_tenant
  ON public.signup_safeguard_trial_claims(tenant_id);
REVOKE ALL ON SEQUENCE public.signup_safeguard_audit_id_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.signup_safeguard_audit_id_seq TO service_role;
REVOKE ALL ON FUNCTION public.signup_safeguard_immutable_record() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.signup_safeguard_check_school_binding() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.signup_safeguard_check_trial_eligibility() FROM PUBLIC, anon, authenticated;
COMMIT;
