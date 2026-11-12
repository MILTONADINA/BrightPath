-- Feature 75 (BPB-PROVIDER-MONEY-MESSAGES-IDENTITY): provider operation separation.
--
-- Recurring mandate, payout, mobile payment prompt and card tokenization are each
-- their own admitted provider operation. Decisions are exact per tenant school,
-- provider, account, environment, country and currency; intents, effects and
-- provider references are distinct identity namespaces; money is integer minor
-- units with an explicit ISO currency; no PAN, CVV or expiry column exists.
--
-- Additive only (rollout step 1). No decision row is inserted, so every operation
-- stays denied in every profile until its own decision is recorded (O-19-3).
-- Every table enables RLS and states an explicit deny to client roles; the
-- backend reaches them only as service_role and predicates tenant and school.
BEGIN;

-- ---------------------------------------------------------------------------
-- ProviderOperationDecision
-- ---------------------------------------------------------------------------
CREATE TABLE public.provider_operation_decisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  family VARCHAR(16) NOT NULL,
  operation VARCHAR(60) NOT NULL,
  provider VARCHAR(60) NOT NULL,
  product_version VARCHAR(60) NOT NULL,
  account_ref VARCHAR(120) NOT NULL,
  environment VARCHAR(16) NOT NULL,
  country CHAR(2) NOT NULL,
  currency CHAR(3),
  evidence_digest VARCHAR(128) NOT NULL,
  valid_from TIMESTAMPTZ NOT NULL,
  valid_to TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT provider_operation_decisions_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT provider_operation_decisions_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT provider_operation_decisions_family_check
    CHECK (family IN ('MONEY', 'MESSAGING', 'IDENTITY')),
  CONSTRAINT provider_operation_decisions_money_operation_check
    CHECK (family <> 'MONEY' OR operation IN ('COLLECTION', 'REFUND', 'PAYOUT', 'MANDATE', 'TOKENIZE', 'PROMPT')),
  CONSTRAINT provider_operation_decisions_messaging_operation_check
    CHECK (family <> 'MESSAGING' OR operation IN ('SMS', 'EMAIL', 'WHATSAPP', 'PUSH')),
  CONSTRAINT provider_operation_decisions_environment_check
    CHECK (environment IN ('SANDBOX', 'LIVE')),
  CONSTRAINT provider_operation_decisions_country_check CHECK (country ~ '^[A-Z]{2}$'),
  CONSTRAINT provider_operation_decisions_currency_check
    CHECK (currency IS NULL OR currency ~ '^[A-Z]{3}$'),
  CONSTRAINT provider_operation_decisions_money_currency_check
    CHECK (family <> 'MONEY' OR operation = 'TOKENIZE' OR currency IS NOT NULL),
  CONSTRAINT provider_operation_decisions_window_check CHECK (valid_to > valid_from),
  CONSTRAINT provider_operation_decisions_scope_key UNIQUE (tenant_id, organization_id, id)
);
CREATE INDEX provider_operation_decisions_lookup_idx
  ON public.provider_operation_decisions (tenant_id, organization_id, family, operation);

-- ---------------------------------------------------------------------------
-- OperationIntent
-- ---------------------------------------------------------------------------
CREATE TABLE public.operation_intents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  operation VARCHAR(16) NOT NULL,
  intent_id UUID NOT NULL,
  input_digest CHAR(64) NOT NULL,
  state VARCHAR(24) NOT NULL,
  decision_id UUID NOT NULL,
  provider VARCHAR(60) NOT NULL,
  account_ref VARCHAR(120) NOT NULL,
  environment VARCHAR(16) NOT NULL,
  country CHAR(2) NOT NULL,
  amount_minor BIGINT,
  currency CHAR(3),
  payer_id UUID,
  recipient_ref VARCHAR(120),
  obligation_ref VARCHAR(120),
  requested_by UUID NOT NULL,
  approved_by UUID,
  version INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT operation_intents_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT operation_intents_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT operation_intents_decision_fkey
    FOREIGN KEY (tenant_id, organization_id, decision_id)
    REFERENCES public.provider_operation_decisions(tenant_id, organization_id, id)
    ON DELETE NO ACTION,
  CONSTRAINT operation_intents_operation_check
    CHECK (operation IN ('MANDATE', 'PAYOUT', 'PROMPT', 'TOKENIZE')),
  CONSTRAINT operation_intents_state_check
    CHECK (state IN ('REQUESTED', 'AWAITING_PROVIDER', 'INDETERMINATE', 'SUCCEEDED', 'FAILED', 'REVOKED')),
  CONSTRAINT operation_intents_money_check CHECK (
    (operation = 'TOKENIZE' AND amount_minor IS NULL AND currency IS NULL)
    OR (operation <> 'TOKENIZE' AND amount_minor > 0 AND currency ~ '^[A-Z]{3}$')
  ),
  CONSTRAINT operation_intents_separation_of_duties_check
    CHECK (approved_by IS NULL OR approved_by <> requested_by),
  CONSTRAINT operation_intents_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT operation_intents_scope_key UNIQUE (tenant_id, organization_id, id)
);
CREATE INDEX operation_intents_scope_idx
  ON public.operation_intents (tenant_id, organization_id, created_at DESC, id DESC);
-- At most one non-terminal PROMPT per (payer, obligation, provider account).
CREATE UNIQUE INDEX operation_intents_one_pending_prompt_idx
  ON public.operation_intents (tenant_id, organization_id, payer_id, obligation_ref, provider, account_ref)
  WHERE operation = 'PROMPT' AND state IN ('REQUESTED', 'AWAITING_PROVIDER', 'INDETERMINATE');

-- ---------------------------------------------------------------------------
-- OperationEffect and its append-only transitions
-- ---------------------------------------------------------------------------
CREATE TABLE public.operation_effects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  intent_ref UUID NOT NULL,
  provider_ref VARCHAR(200),
  state VARCHAR(24) NOT NULL,
  settled_amount_minor BIGINT,
  currency CHAR(3),
  version INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT operation_effects_intent_fkey
    FOREIGN KEY (tenant_id, organization_id, intent_ref)
    REFERENCES public.operation_intents(tenant_id, organization_id, id) ON DELETE NO ACTION,
  CONSTRAINT operation_effects_state_check
    CHECK (state IN ('REQUESTED', 'AWAITING_PROVIDER', 'INDETERMINATE', 'SUCCEEDED', 'FAILED', 'REVOKED')),
  CONSTRAINT operation_effects_money_check CHECK (
    (settled_amount_minor IS NULL OR (settled_amount_minor >= 0 AND currency IS NOT NULL))
    AND (currency IS NULL OR currency ~ '^[A-Z]{3}$')
  ),
  CONSTRAINT operation_effects_intent_key UNIQUE (tenant_id, intent_ref),
  CONSTRAINT operation_effects_scope_key UNIQUE (tenant_id, organization_id, id)
);

CREATE TABLE public.operation_effect_transitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  effect_ref UUID NOT NULL,
  sequence INTEGER NOT NULL,
  from_state VARCHAR(24),
  to_state VARCHAR(24) NOT NULL,
  actor_id UUID,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT operation_effect_transitions_effect_fkey
    FOREIGN KEY (tenant_id, organization_id, effect_ref)
    REFERENCES public.operation_effects(tenant_id, organization_id, id) ON DELETE NO ACTION,
  CONSTRAINT operation_effect_transitions_sequence_check CHECK (sequence >= 1),
  CONSTRAINT operation_effect_transitions_sequence_key UNIQUE (tenant_id, effect_ref, sequence)
);

CREATE OR REPLACE FUNCTION public.operation_effect_transitions_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'operation_effect_transitions is append-only'
    USING ERRCODE = '42501';
END;
$$;
REVOKE ALL ON FUNCTION public.operation_effect_transitions_append_only() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER operation_effect_transitions_append_only
  BEFORE UPDATE OR DELETE ON public.operation_effect_transitions
  FOR EACH ROW EXECUTE FUNCTION public.operation_effect_transitions_append_only();

-- ---------------------------------------------------------------------------
-- ProviderReference: opaque tokenization token bound to tenant, school and payer
-- ---------------------------------------------------------------------------
CREATE TABLE public.payment_methods_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  payer_id UUID NOT NULL,
  intent_ref UUID NOT NULL,
  provider VARCHAR(60) NOT NULL,
  provider_token_ciphertext TEXT NOT NULL,
  provider_token_digest CHAR(64) NOT NULL,
  brand_last4_masked VARCHAR(32),
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT payment_methods_tokens_intent_fkey
    FOREIGN KEY (tenant_id, organization_id, intent_ref)
    REFERENCES public.operation_intents(tenant_id, organization_id, id) ON DELETE NO ACTION,
  CONSTRAINT payment_methods_tokens_masked_check
    CHECK (brand_last4_masked IS NULL OR brand_last4_masked ~ '^[A-Za-z][A-Za-z ]{0,19} \*\*\*\*[0-9]{4}$'),
  CONSTRAINT payment_methods_tokens_token_key UNIQUE (provider, provider_token_digest),
  CONSTRAINT payment_methods_tokens_intent_key UNIQUE (tenant_id, intent_ref)
);
CREATE INDEX payment_methods_tokens_payer_idx
  ON public.payment_methods_tokens (tenant_id, organization_id, payer_id);

-- ---------------------------------------------------------------------------
-- Mandate and payout records
-- ---------------------------------------------------------------------------
CREATE TABLE public.mandates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  intent_ref UUID NOT NULL,
  operation_effect_id UUID NOT NULL,
  payer_id UUID NOT NULL,
  amount_minor BIGINT NOT NULL,
  currency CHAR(3) NOT NULL,
  status VARCHAR(24) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT mandates_intent_fkey
    FOREIGN KEY (tenant_id, organization_id, intent_ref)
    REFERENCES public.operation_intents(tenant_id, organization_id, id) ON DELETE NO ACTION,
  CONSTRAINT mandates_effect_fkey
    FOREIGN KEY (tenant_id, organization_id, operation_effect_id)
    REFERENCES public.operation_effects(tenant_id, organization_id, id) ON DELETE NO ACTION,
  CONSTRAINT mandates_amount_check CHECK (amount_minor > 0),
  CONSTRAINT mandates_currency_check CHECK (currency ~ '^[A-Z]{3}$'),
  CONSTRAINT mandates_status_check
    CHECK (status IN ('REQUESTED', 'AWAITING_PROVIDER', 'INDETERMINATE', 'SUCCEEDED', 'FAILED', 'REVOKED')),
  CONSTRAINT mandates_intent_key UNIQUE (tenant_id, intent_ref)
);
CREATE INDEX mandates_payer_idx ON public.mandates (tenant_id, organization_id, payer_id);

CREATE TABLE public.payouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  intent_ref UUID NOT NULL,
  operation_effect_id UUID NOT NULL,
  recipient_ref VARCHAR(120) NOT NULL,
  amount_minor BIGINT NOT NULL,
  currency CHAR(3) NOT NULL,
  status VARCHAR(24) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT payouts_intent_fkey
    FOREIGN KEY (tenant_id, organization_id, intent_ref)
    REFERENCES public.operation_intents(tenant_id, organization_id, id) ON DELETE NO ACTION,
  CONSTRAINT payouts_effect_fkey
    FOREIGN KEY (tenant_id, organization_id, operation_effect_id)
    REFERENCES public.operation_effects(tenant_id, organization_id, id) ON DELETE NO ACTION,
  CONSTRAINT payouts_amount_check CHECK (amount_minor > 0),
  CONSTRAINT payouts_currency_check CHECK (currency ~ '^[A-Z]{3}$'),
  CONSTRAINT payouts_status_check
    CHECK (status IN ('REQUESTED', 'AWAITING_PROVIDER', 'INDETERMINATE', 'SUCCEEDED', 'FAILED', 'REVOKED')),
  CONSTRAINT payouts_intent_key UNIQUE (tenant_id, intent_ref)
);
CREATE INDEX payouts_scope_idx ON public.payouts (tenant_id, organization_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- RLS: enabled on every table, explicit deny to client roles, no grants.
-- ---------------------------------------------------------------------------
REVOKE ALL ON TABLE public.provider_operation_decisions FROM anon, authenticated;
REVOKE ALL ON TABLE public.operation_intents FROM anon, authenticated;
REVOKE ALL ON TABLE public.operation_effects FROM anon, authenticated;
REVOKE ALL ON TABLE public.operation_effect_transitions FROM anon, authenticated;
REVOKE ALL ON TABLE public.payment_methods_tokens FROM anon, authenticated;
REVOKE ALL ON TABLE public.mandates FROM anon, authenticated;
REVOKE ALL ON TABLE public.payouts FROM anon, authenticated;

ALTER TABLE public.provider_operation_decisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY provider_operation_decisions_deny_direct ON public.provider_operation_decisions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.operation_intents ENABLE ROW LEVEL SECURITY;
CREATE POLICY operation_intents_deny_direct ON public.operation_intents
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.operation_effects ENABLE ROW LEVEL SECURITY;
CREATE POLICY operation_effects_deny_direct ON public.operation_effects
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.operation_effect_transitions ENABLE ROW LEVEL SECURITY;
CREATE POLICY operation_effect_transitions_deny_direct ON public.operation_effect_transitions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.payment_methods_tokens ENABLE ROW LEVEL SECURITY;
CREATE POLICY payment_methods_tokens_deny_direct ON public.payment_methods_tokens
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.mandates ENABLE ROW LEVEL SECURITY;
CREATE POLICY mandates_deny_direct ON public.mandates
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.payouts ENABLE ROW LEVEL SECURITY;
CREATE POLICY payouts_deny_direct ON public.payouts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
