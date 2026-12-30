-- Practice-only candidate for BP-SAAS-TRIAL-001. This migration grants no
-- release admission. All rows are tenant data, accessed only by NestJS after
-- authenticated scope resolution; provider and founder ports are server-owned.
-- Existing tenant_trials remains the canonical trial window/state.
-- A payment key is scoped by tenant and merchant account. The exclusion
-- constraint keeps one merchant account's reference applied once on the whole
-- platform, so the same provider payment can never open a second school.
-- Forward recovery: receipts are retained; a correction is a new effect.
BEGIN;
CREATE UNIQUE INDEX schools_trial_scope_key ON public.schools (tenant_id, id);
CREATE UNIQUE INDEX tenant_trials_scope_key ON public.tenant_trials (tenant_id, id);
-- One row per school, keyed by tenant and school. A tenant still holds one:
-- tenant_trials_tenant_key allows one trial per tenant and trial_id is unique.
CREATE TABLE public.school_trial_lifecycle (
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  school_id uuid NOT NULL UNIQUE,
  trial_id uuid NOT NULL UNIQUE,
  owner_id uuid NOT NULL,
  owner_digest varchar(64) NOT NULL UNIQUE,
  policy jsonb NOT NULL,
  sms_used integer NOT NULL DEFAULT 0 CHECK (sms_used >= 0),
  FOREIGN KEY (tenant_id, school_id) REFERENCES public.schools(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, trial_id) REFERENCES public.tenant_trials(tenant_id, id) ON DELETE RESTRICT,
  PRIMARY KEY (tenant_id, school_id),
  CHECK (jsonb_typeof(policy) = 'object'),
  CHECK (sms_used <= (policy->>'smsAllowance')::integer)
);
COMMENT ON TABLE public.school_trial_lifecycle IS
  'Tenant-scoped practice lifecycle; immutable eligibility and versioned policy. No release operation admitted.';
CREATE TABLE public.school_trial_payments (
  effect_id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  school_id uuid NOT NULL,
  quote_id uuid NOT NULL UNIQUE,
  provider text NOT NULL,
  merchant_account_id text NOT NULL,
  payment_ref text NOT NULL,
  offer_id uuid NOT NULL REFERENCES public.commercial_offers(id) ON DELETE RESTRICT,
  offer_version integer NOT NULL CHECK (offer_version > 0),
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  currency varchar(3) NOT NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL CHECK (ends_at > starts_at),
  FOREIGN KEY (tenant_id, school_id) REFERENCES public.school_trial_lifecycle(tenant_id, school_id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, provider, merchant_account_id, payment_ref),
  CONSTRAINT school_trial_payments_reference_applied_once
    EXCLUDE USING btree (provider WITH =, merchant_account_id WITH =, payment_ref WITH =)
);
CREATE INDEX school_trial_payments_scope_idx ON public.school_trial_payments(tenant_id, school_id);
CREATE TABLE public.school_trial_reminders (
  tenant_id uuid NOT NULL,
  school_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('trial', 'renewal')),
  period_end timestamptz NOT NULL,
  point integer NOT NULL CHECK (point >= 0),
  due_at timestamptz NOT NULL,
  channel text NOT NULL CHECK (channel = 'in_app'),
  PRIMARY KEY (tenant_id, school_id, kind, period_end, point),
  FOREIGN KEY (tenant_id, school_id) REFERENCES public.school_trial_lifecycle(tenant_id, school_id) ON DELETE RESTRICT
);
ALTER TABLE public.school_trial_lifecycle ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_trial_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_trial_reminders ENABLE ROW LEVEL SECURITY;
CREATE POLICY school_trial_lifecycle_deny_direct ON public.school_trial_lifecycle
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY school_trial_payments_deny_direct ON public.school_trial_payments
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY school_trial_reminders_deny_direct ON public.school_trial_reminders
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.school_trial_lifecycle, public.school_trial_payments, public.school_trial_reminders FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.school_trial_lifecycle TO service_role;
GRANT SELECT, INSERT ON public.school_trial_payments, public.school_trial_reminders TO service_role;
REVOKE DELETE, TRUNCATE ON public.school_trial_lifecycle, public.school_trial_payments, public.school_trial_reminders FROM service_role;
CREATE FUNCTION public.school_trial_policy_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF ROW(NEW.tenant_id, NEW.school_id, NEW.trial_id, NEW.owner_id, NEW.owner_digest, NEW.policy)
    IS DISTINCT FROM ROW(OLD.tenant_id, OLD.school_id, OLD.trial_id, OLD.owner_id, OLD.owner_digest, OLD.policy) THEN
    RAISE EXCEPTION 'TRIAL_POLICY_IMMUTABLE';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.school_trial_policy_immutable() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER school_trial_policy_immutable BEFORE UPDATE ON public.school_trial_lifecycle
  FOR EACH ROW EXECUTE FUNCTION public.school_trial_policy_immutable();
CREATE TRIGGER school_trial_payments_append_only BEFORE UPDATE OR DELETE ON public.school_trial_payments
  FOR EACH ROW EXECUTE FUNCTION public.tenancy_lifecycle_append_only_guard();
CREATE TRIGGER school_trial_payments_no_truncate BEFORE TRUNCATE ON public.school_trial_payments
  FOR EACH STATEMENT EXECUTE FUNCTION public.tenancy_lifecycle_append_only_guard();
CREATE TRIGGER school_trial_reminders_append_only BEFORE UPDATE OR DELETE ON public.school_trial_reminders
  FOR EACH ROW EXECUTE FUNCTION public.tenancy_lifecycle_append_only_guard();
COMMIT;
