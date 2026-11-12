-- File name: supabase/migrations/20261112083157_75_provider_operation_reservations.sql
-- Feature 75 FR-014: one authoritative entitlement hold per money-bearing
-- provider intent, written inside the dispatch transaction before any
-- provider call (under the tenant finance advisory lock). Tenant- and
-- school-scoped; RLS enabled with an explicit deny to client roles (the
-- backend connects as service_role and predicates tenant_id AND
-- organization_id on every query).
BEGIN;

CREATE TABLE public.provider_operation_reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  intent_ref UUID NOT NULL,
  effect_ref UUID NOT NULL,
  operation VARCHAR(16) NOT NULL,
  obligation_kind VARCHAR(24) NOT NULL,
  obligation_ref VARCHAR(120) NOT NULL,
  amount_minor BIGINT NOT NULL,
  currency CHAR(3) NOT NULL,
  state VARCHAR(16) NOT NULL DEFAULT 'HELD',
  released_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT provider_operation_reservations_intent_fkey
    FOREIGN KEY (tenant_id, organization_id, intent_ref)
    REFERENCES public.operation_intents(tenant_id, organization_id, id) ON DELETE NO ACTION,
  CONSTRAINT provider_operation_reservations_effect_fkey
    FOREIGN KEY (tenant_id, organization_id, effect_ref)
    REFERENCES public.operation_effects(tenant_id, organization_id, id) ON DELETE NO ACTION,
  CONSTRAINT provider_operation_reservations_operation_check
    CHECK (operation IN ('PROMPT', 'MANDATE', 'PAYOUT')),
  CONSTRAINT provider_operation_reservations_kind_check
    CHECK (obligation_kind IN ('INVOICE', 'PAYOUT_ENTITLEMENT')),
  CONSTRAINT provider_operation_reservations_amount_check CHECK (amount_minor > 0),
  CONSTRAINT provider_operation_reservations_currency_check CHECK (currency ~ '^[A-Z]{3}$'),
  CONSTRAINT provider_operation_reservations_state_check
    CHECK (state IN ('HELD', 'RELEASED', 'SETTLED')),
  CONSTRAINT provider_operation_reservations_released_check
    CHECK ((state = 'HELD') = (released_at IS NULL) OR state = 'SETTLED'),
  CONSTRAINT provider_operation_reservations_intent_key UNIQUE (tenant_id, intent_ref)
);

-- Headroom read: active holds for one obligation in one currency.
CREATE INDEX provider_operation_reservations_obligation_idx
  ON public.provider_operation_reservations
  (tenant_id, organization_id, obligation_kind, obligation_ref, currency, state);

REVOKE ALL ON TABLE public.provider_operation_reservations FROM anon, authenticated;

ALTER TABLE public.provider_operation_reservations ENABLE ROW LEVEL SECURITY;
CREATE POLICY provider_operation_reservations_deny_direct ON public.provider_operation_reservations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
