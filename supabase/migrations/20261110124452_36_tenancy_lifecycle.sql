-- Feature 36 tenancy lifecycle (features/feature-36-tenancy-lifecycle.md).
-- FR-022 restriction windows + append-only transition facts; FR-008 versioned
-- commercial offers (closed PLATFORM_CATALOGUE control-plane class, scoped by
-- eligible_tenant_id, no default row); FR-006/FR-007 subscription terms; FR-011/
-- FR-012 trials; FR-016 school display-name versions; FR-002 quota
-- reservations. Additive only: no existing table, column or default changes.
-- Backend Prisma (service_role) is the only writer; direct client access is
-- denied by restrictive policies on every new table.

CREATE OR REPLACE FUNCTION public.tenancy_lifecycle_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'tenancy lifecycle facts are append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

-- An approved offer is immutable; only its state may move to 'retired'.
CREATE OR REPLACE FUNCTION public.commercial_offers_immutable_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'commercial offers are never deleted'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF OLD.state <> 'draft'
     AND ((to_jsonb(NEW) - 'state') <> (to_jsonb(OLD) - 'state')
          OR NOT (OLD.state = 'approved' AND NEW.state IN ('approved', 'retired'))) THEN
    RAISE EXCEPTION 'an approved commercial offer is immutable'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS public.tenant_restrictions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  kind varchar(16) NOT NULL CHECK (kind IN ('restrict', 'suspend')),
  state varchar(16) NOT NULL CHECK (state IN ('in_force', 'lifted', 'cancelled')),
  effective_at timestamptz NOT NULL,
  reason text NOT NULL CHECK (length(reason) BETWEEN 3 AND 500),
  restricted_by uuid NOT NULL,
  lift_effective_at timestamptz,
  lift_reason text CHECK (lift_reason IS NULL OR length(lift_reason) BETWEEN 3 AND 500),
  lifted_by uuid,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tenant_restrictions_lift_complete CHECK (
    (state = 'in_force' AND lift_effective_at IS NULL AND lifted_by IS NULL)
    OR (state <> 'in_force' AND lift_effective_at IS NOT NULL AND lifted_by IS NOT NULL)
  )
);
CREATE UNIQUE INDEX IF NOT EXISTS tenant_restrictions_one_in_force
  ON public.tenant_restrictions (tenant_id) WHERE state = 'in_force';
CREATE INDEX IF NOT EXISTS idx_tenant_restrictions_tenant_state
  ON public.tenant_restrictions (tenant_id, state);

CREATE TABLE IF NOT EXISTS public.tenant_restriction_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  restriction_id uuid NOT NULL REFERENCES public.tenant_restrictions(id) ON DELETE RESTRICT,
  transition varchar(16) NOT NULL CHECK (transition IN ('restrict', 'lift')),
  effective_at timestamptz NOT NULL,
  reason text NOT NULL,
  actor_id uuid NOT NULL,
  intent_id varchar(128) NOT NULL CHECK (length(intent_id) BETWEEN 1 AND 128),
  request_digest varchar(64) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tenant_restriction_events_intent_key UNIQUE (tenant_id, intent_id)
);
CREATE INDEX IF NOT EXISTS idx_tenant_restriction_events_restriction
  ON public.tenant_restriction_events (tenant_id, restriction_id);

CREATE TABLE IF NOT EXISTS public.commercial_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_key varchar(64) NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  plan_code varchar(100) NOT NULL,
  eligible_tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  cohort varchar(100),
  country_code varchar(2) NOT NULL CHECK (country_code ~ '^[A-Z]{2}$'),
  currency varchar(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  price_amount numeric(14, 2) CHECK (price_amount IS NULL OR price_amount >= 0),
  billing_period varchar(16) NOT NULL CHECK (billing_period IN ('agreement', 'month', 'year')),
  tax_code varchar(50) NOT NULL,
  tax_rate numeric(6, 4) NOT NULL CHECK (tax_rate >= 0 AND tax_rate < 1),
  entitlements jsonb NOT NULL,
  trial_days integer CHECK (trial_days IS NULL OR trial_days BETWEEN 1 AND 366),
  trial_conversion varchar(16) CHECK (trial_conversion IS NULL OR trial_conversion IN ('none')),
  terms_ref varchar(200) NOT NULL,
  state varchar(16) NOT NULL CHECK (state IN ('draft', 'approved', 'retired')),
  authored_by uuid NOT NULL,
  approved_by uuid,
  approved_at timestamptz,
  valid_from timestamptz NOT NULL,
  valid_to timestamptz NOT NULL,
  intent_id varchar(128) NOT NULL,
  request_digest varchar(64) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT commercial_offers_intent_key UNIQUE (intent_id),
  CONSTRAINT commercial_offers_key_version_key UNIQUE (offer_key, version),
  CONSTRAINT commercial_offers_window CHECK (valid_to > valid_from),
  CONSTRAINT commercial_offers_trial_terms CHECK ((trial_days IS NULL) = (trial_conversion IS NULL)),
  CONSTRAINT commercial_offers_second_person CHECK (approved_by IS NULL OR approved_by <> authored_by),
  CONSTRAINT commercial_offers_approval_complete CHECK (
    (state = 'draft' AND approved_by IS NULL AND approved_at IS NULL)
    OR (state <> 'draft' AND approved_by IS NOT NULL AND approved_at IS NOT NULL)
  )
);
CREATE INDEX IF NOT EXISTS idx_commercial_offers_tenant_state
  ON public.commercial_offers (eligible_tenant_id, state);

CREATE TABLE IF NOT EXISTS public.tenant_subscription_terms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  offer_id uuid NOT NULL REFERENCES public.commercial_offers(id) ON DELETE RESTRICT,
  offer_version integer NOT NULL CHECK (offer_version > 0),
  state varchar(20) NOT NULL CHECK (state IN ('pending_evidence', 'active', 'refused')),
  evidence_ref varchar(200),
  effect_id uuid NOT NULL,
  intent_id varchar(128) NOT NULL,
  request_digest varchar(64) NOT NULL,
  activated_by uuid NOT NULL,
  activated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tenant_subscription_terms_effect_key UNIQUE (effect_id),
  CONSTRAINT tenant_subscription_terms_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT tenant_subscription_terms_active_stamp CHECK ((state = 'active') = (activated_at IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS tenant_subscription_terms_one_current
  ON public.tenant_subscription_terms (tenant_id) WHERE state IN ('pending_evidence', 'active');
CREATE INDEX IF NOT EXISTS idx_tenant_subscription_terms_tenant_state
  ON public.tenant_subscription_terms (tenant_id, state);

CREATE TABLE IF NOT EXISTS public.tenant_trials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  offer_id uuid NOT NULL REFERENCES public.commercial_offers(id) ON DELETE RESTRICT,
  offer_version integer NOT NULL CHECK (offer_version > 0),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  conversion varchar(16) NOT NULL CHECK (conversion IN ('none')),
  state varchar(16) NOT NULL CHECK (state IN ('active', 'cancelled')),
  intent_id varchar(128) NOT NULL,
  request_digest varchar(64) NOT NULL,
  started_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tenant_trials_tenant_key UNIQUE (tenant_id),
  CONSTRAINT tenant_trials_window CHECK (ends_at > starts_at)
);

CREATE TABLE IF NOT EXISTS public.school_name_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  version integer NOT NULL CHECK (version > 0),
  display_name varchar(255) NOT NULL CHECK (length(display_name) >= 1),
  previous_name varchar(255) NOT NULL,
  intent_id varchar(128) NOT NULL,
  request_digest varchar(64) NOT NULL,
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT school_name_versions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT school_name_versions_version_key UNIQUE (organization_id, version)
);
CREATE INDEX IF NOT EXISTS idx_school_name_versions_scope
  ON public.school_name_versions (tenant_id, organization_id);

CREATE TABLE IF NOT EXISTS public.quota_reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  counter_key varchar(32) NOT NULL CHECK (counter_key IN ('max_students', 'max_staff')),
  units integer NOT NULL CHECK (units > 0),
  state varchar(16) NOT NULL CHECK (state IN ('held', 'committed', 'released')),
  outcome_ref varchar(200),
  intent_id varchar(128) NOT NULL,
  request_digest varchar(64) NOT NULL,
  settled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT quota_reservations_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT quota_reservations_outcome_proof CHECK (
    (state = 'held' AND settled_at IS NULL)
    OR (state <> 'held' AND settled_at IS NOT NULL AND outcome_ref IS NOT NULL)
  )
);
CREATE INDEX IF NOT EXISTS idx_quota_reservations_held
  ON public.quota_reservations (tenant_id, counter_key, state);

-- Append-only facts: any UPDATE or DELETE is refused.
CREATE TRIGGER tenant_restriction_events_append_only
  BEFORE UPDATE OR DELETE ON public.tenant_restriction_events
  FOR EACH ROW EXECUTE FUNCTION public.tenancy_lifecycle_append_only_guard();
CREATE TRIGGER school_name_versions_append_only
  BEFORE UPDATE OR DELETE ON public.school_name_versions
  FOR EACH ROW EXECUTE FUNCTION public.tenancy_lifecycle_append_only_guard();
CREATE TRIGGER commercial_offers_immutable
  BEFORE UPDATE OR DELETE ON public.commercial_offers
  FOR EACH ROW EXECUTE FUNCTION public.commercial_offers_immutable_guard();

-- RLS on, direct client access denied (static, per table).
ALTER TABLE public.tenant_restrictions ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_restrictions_deny_direct ON public.tenant_restrictions
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.tenant_restriction_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_restriction_events_deny_direct ON public.tenant_restriction_events
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.commercial_offers ENABLE ROW LEVEL SECURITY;
CREATE POLICY commercial_offers_deny_direct ON public.commercial_offers
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.tenant_subscription_terms ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_subscription_terms_deny_direct ON public.tenant_subscription_terms
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.tenant_trials ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_trials_deny_direct ON public.tenant_trials
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.school_name_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY school_name_versions_deny_direct ON public.school_name_versions
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.quota_reservations ENABLE ROW LEVEL SECURITY;
CREATE POLICY quota_reservations_deny_direct ON public.quota_reservations
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.tenant_restrictions, public.tenant_restriction_events,
  public.commercial_offers, public.tenant_subscription_terms, public.tenant_trials,
  public.school_name_versions, public.quota_reservations FROM anon, authenticated;
