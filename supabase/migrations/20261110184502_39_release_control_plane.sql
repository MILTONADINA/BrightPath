-- Feature 93 (BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY): SaaS lifecycle contracts.
-- BP-SAAS-RENEW-001 / PAST-DUE-001 / CANCEL-001 / REACTIVATE-001 (FR-007..FR-014).
-- Expand-only: adds tenant_subscription.version and the term, collection-intent,
-- policy, cancellation, reactivation and transition tables. Every table is
-- tenant-scoped (subscription_policies.tenant_id NULL is the declared platform
-- default control-plane class with operator-only writes), RLS-enabled with a
-- deny-direct policy for browser roles; facts are append-only. No policy values
-- are seeded (O-93-1): with no policy row, past-due cannot be entered.
-- The free-text tenant_subscription.status CHECK is deferred (open question).
BEGIN;

ALTER TABLE public.tenant_subscription
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

ALTER TABLE public.tenant_subscription
  ADD CONSTRAINT uq_tenant_subscription_tenant_id UNIQUE (tenant_id, id);

CREATE OR REPLACE FUNCTION public.bp_subscription_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'subscription.append_only: % on % is not permitted', TG_OP, TG_TABLE_NAME
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

CREATE TABLE IF NOT EXISTS public.subscription_terms (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL,
  subscription_id  uuid NOT NULL,
  term_no          integer NOT NULL CHECK (term_no >= 1),
  starts_at        timestamptz NOT NULL,
  ends_at          timestamptz NOT NULL,
  plan_version_id  varchar(128) NOT NULL,
  price_version_id varchar(128) NOT NULL,
  currency         char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  amount           numeric(20, 6) NOT NULL CHECK (amount >= 0),
  status           varchar(32) NOT NULL
    CHECK (status IN ('pending_collection', 'active', 'collection_failed', 'cancelled')),
  source           varchar(16) NOT NULL CHECK (source IN ('renewal', 'reactivation', 'baseline')),
  intent_id        uuid NOT NULL,
  request_digest   varchar(64) NOT NULL,
  created_by       uuid,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT subscription_terms_window CHECK (ends_at > starts_at),
  CONSTRAINT uq_subscription_terms_term_no UNIQUE (subscription_id, term_no),
  CONSTRAINT uq_subscription_terms_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT uq_subscription_terms_tenant_id UNIQUE (tenant_id, id),
  CONSTRAINT subscription_terms_subscription_fk FOREIGN KEY (tenant_id, subscription_id)
    REFERENCES public.tenant_subscription (tenant_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS public.collection_intents (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL,
  subscription_id uuid NOT NULL,
  term_id         uuid NOT NULL,
  amount          numeric(20, 6) NOT NULL CHECK (amount >= 0),
  currency        char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  method          varchar(16) NOT NULL CHECK (method IN ('manual', 'provider')),
  status          varchar(16) NOT NULL
    CHECK (status IN ('pending', 'settled', 'failed', 'indeterminate')),
  effect_id       uuid NOT NULL,
  evidence_ref    varchar(255),
  provider_ref    varchar(255),
  disputed        boolean NOT NULL DEFAULT false,
  settled_amount  numeric(20, 6),
  reconciled_at   timestamptz,
  reconciled_by   uuid,
  version         integer NOT NULL DEFAULT 1,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT collection_intents_settled_evidence
    CHECK (status <> 'settled' OR (evidence_ref IS NOT NULL AND settled_amount = amount)),
  CONSTRAINT uq_collection_intents_term UNIQUE (term_id),
  CONSTRAINT uq_collection_intents_effect UNIQUE (effect_id),
  CONSTRAINT collection_intents_term_fk FOREIGN KEY (tenant_id, term_id)
    REFERENCES public.subscription_terms (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT collection_intents_subscription_fk FOREIGN KEY (tenant_id, subscription_id)
    REFERENCES public.tenant_subscription (tenant_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_collection_intents_subscription
  ON public.collection_intents (tenant_id, subscription_id);

CREATE TABLE IF NOT EXISTS public.subscription_policies (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id               uuid REFERENCES public.tenants (id) ON DELETE RESTRICT,
  policy_version          integer NOT NULL CHECK (policy_version >= 1),
  grace_period_hours      integer CHECK (grace_period_hours >= 0),
  notice_hours            integer CHECK (notice_hours >= 0),
  appeal_window_hours     integer CHECK (appeal_window_hours >= 0),
  skew_tolerance_seconds  integer NOT NULL CHECK (skew_tolerance_seconds BETWEEN 0 AND 3600),
  outage_rule             varchar(16) CHECK (outage_rule IN ('extend_grace', 'retain_access')),
  allows_immediate_cancel boolean NOT NULL DEFAULT false,
  minimum_rights          jsonb NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(minimum_rights) = 'array'),
  effective_at            timestamptz NOT NULL,
  reason                  varchar(500) NOT NULL,
  supersedes              uuid REFERENCES public.subscription_policies (id) ON DELETE RESTRICT,
  approved_by             uuid NOT NULL,
  created_at              timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_subscription_policies_version
  ON public.subscription_policies (tenant_id, policy_version) NULLS NOT DISTINCT;

CREATE TABLE IF NOT EXISTS public.subscription_cancellations (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL,
  subscription_id uuid NOT NULL,
  intent_id       uuid NOT NULL,
  request_digest  varchar(64) NOT NULL,
  effective_at    timestamptz NOT NULL,
  requested_at    timestamptz NOT NULL,
  reason          varchar(500) NOT NULL,
  base_version    integer NOT NULL,
  actor_user_id   uuid,
  actor_kind      varchar(16) NOT NULL CHECK (actor_kind IN ('operator', 'school_admin', 'job')),
  consequences    jsonb NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_subscription_cancellations_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT subscription_cancellations_subscription_fk FOREIGN KEY (tenant_id, subscription_id)
    REFERENCES public.tenant_subscription (tenant_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_subscription_cancellations_subscription
  ON public.subscription_cancellations (tenant_id, subscription_id);

CREATE TABLE IF NOT EXISTS public.subscription_reactivations (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL,
  subscription_id uuid NOT NULL,
  intent_id       uuid NOT NULL,
  request_digest  varchar(64) NOT NULL,
  new_terms_ref   varchar(128) NOT NULL,
  new_term_id     uuid NOT NULL,
  actor_user_id   uuid,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_subscription_reactivations_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT subscription_reactivations_subscription_fk FOREIGN KEY (tenant_id, subscription_id)
    REFERENCES public.tenant_subscription (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT subscription_reactivations_term_fk FOREIGN KEY (tenant_id, new_term_id)
    REFERENCES public.subscription_terms (tenant_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS public.subscription_transitions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL,
  subscription_id uuid NOT NULL,
  transition      varchar(48) NOT NULL,
  from_status     varchar(32) NOT NULL,
  to_status       varchar(32) NOT NULL,
  from_version    integer NOT NULL,
  to_version      integer NOT NULL,
  policy_id       uuid REFERENCES public.subscription_policies (id) ON DELETE RESTRICT,
  evidence_ref    varchar(255),
  intent_id       uuid,
  actor_user_id   uuid,
  actor_kind      varchar(16) NOT NULL CHECK (actor_kind IN ('operator', 'school_admin', 'job')),
  recorded_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT subscription_transitions_version CHECK (to_version = from_version + 1),
  CONSTRAINT uq_subscription_transitions_version UNIQUE (subscription_id, to_version),
  CONSTRAINT subscription_transitions_subscription_fk FOREIGN KEY (tenant_id, subscription_id)
    REFERENCES public.tenant_subscription (tenant_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_subscription_transitions_intent
  ON public.subscription_transitions (tenant_id, subscription_id, intent_id);

ALTER TABLE public.subscription_terms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collection_intents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_cancellations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_reactivations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_transitions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS subscription_terms_deny_direct ON public.subscription_terms;
CREATE POLICY subscription_terms_deny_direct ON public.subscription_terms
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS collection_intents_deny_direct ON public.collection_intents;
CREATE POLICY collection_intents_deny_direct ON public.collection_intents
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS subscription_policies_deny_direct ON public.subscription_policies;
CREATE POLICY subscription_policies_deny_direct ON public.subscription_policies
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS subscription_cancellations_deny_direct ON public.subscription_cancellations;
CREATE POLICY subscription_cancellations_deny_direct ON public.subscription_cancellations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS subscription_reactivations_deny_direct ON public.subscription_reactivations;
CREATE POLICY subscription_reactivations_deny_direct ON public.subscription_reactivations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS subscription_transitions_deny_direct ON public.subscription_transitions;
CREATE POLICY subscription_transitions_deny_direct ON public.subscription_transitions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP TRIGGER IF EXISTS subscription_policies_append_only ON public.subscription_policies;
CREATE TRIGGER subscription_policies_append_only
  BEFORE UPDATE OR DELETE ON public.subscription_policies
  FOR EACH ROW EXECUTE FUNCTION public.bp_subscription_append_only_guard();
DROP TRIGGER IF EXISTS subscription_cancellations_append_only ON public.subscription_cancellations;
CREATE TRIGGER subscription_cancellations_append_only
  BEFORE UPDATE OR DELETE ON public.subscription_cancellations
  FOR EACH ROW EXECUTE FUNCTION public.bp_subscription_append_only_guard();
DROP TRIGGER IF EXISTS subscription_reactivations_append_only ON public.subscription_reactivations;
CREATE TRIGGER subscription_reactivations_append_only
  BEFORE UPDATE OR DELETE ON public.subscription_reactivations
  FOR EACH ROW EXECUTE FUNCTION public.bp_subscription_append_only_guard();
DROP TRIGGER IF EXISTS subscription_transitions_append_only ON public.subscription_transitions;
CREATE TRIGGER subscription_transitions_append_only
  BEFORE UPDATE OR DELETE ON public.subscription_transitions
  FOR EACH ROW EXECUTE FUNCTION public.bp_subscription_append_only_guard();

REVOKE ALL ON TABLE public.subscription_terms FROM anon, authenticated;
REVOKE ALL ON TABLE public.collection_intents FROM anon, authenticated;
REVOKE ALL ON TABLE public.subscription_policies FROM anon, authenticated;
REVOKE ALL ON TABLE public.subscription_cancellations FROM anon, authenticated;
REVOKE ALL ON TABLE public.subscription_reactivations FROM anon, authenticated;
REVOKE ALL ON TABLE public.subscription_transitions FROM anon, authenticated;

COMMIT;
