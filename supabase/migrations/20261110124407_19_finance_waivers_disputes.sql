-- feature-19 finance collection: FR-020 waivers and FR-024 payment disputes.
--
-- finance_waivers: one exact waiver ledger transition per intent. It never
--   writes invoices.amount_paid or any payment row, so a waiver cannot look
--   like cash or provider settlement. The decider is never the requester.
-- finance_payment_disputes: one dispute per intent against one settled
--   payment; the payment row is never edited. Resolver is never the opener
--   (a withdrawal by the opener is the only exception).
-- finance_payment_dispute_events: append-only versioned transitions.
-- Backend-only (service_role bypasses RLS); client roles are denied directly.
-- Reversible: drop the three tables (no existing table is altered).
BEGIN;

CREATE TABLE IF NOT EXISTS public.finance_waivers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  invoice_id uuid NOT NULL REFERENCES public.invoices(id) ON DELETE RESTRICT,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  intent_id uuid NOT NULL,
  semantic_digest varchar(64) NOT NULL CHECK (semantic_digest ~ '^[0-9a-f]{64}$'),
  amount numeric(15, 2) NOT NULL CHECK (amount > 0),
  currency varchar(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  reason text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 3 AND 500),
  policy_reference varchar(120) NOT NULL CHECK (char_length(btrim(policy_reference)) >= 1),
  status varchar(20) NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'applied', 'rejected')),
  requested_by uuid NOT NULL,
  requested_at timestamptz NOT NULL DEFAULT now(),
  decided_by uuid NULL,
  decided_at timestamptz NULL,
  decision_intent_id uuid NULL,
  decision_digest varchar(64) NULL,
  decision_note text NULL CHECK (decision_note IS NULL OR char_length(decision_note) <= 500),
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_finance_waivers_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT uq_finance_waivers_decision_intent UNIQUE (tenant_id, decision_intent_id),
  CONSTRAINT finance_waivers_decision_shape CHECK (
    (status = 'requested' AND decided_by IS NULL AND decided_at IS NULL AND decision_intent_id IS NULL)
    OR (status <> 'requested' AND decided_by IS NOT NULL AND decided_at IS NOT NULL
        AND decision_intent_id IS NOT NULL AND decided_by <> requested_by)
  )
);

CREATE INDEX IF NOT EXISTS idx_finance_waivers_invoice
  ON public.finance_waivers (tenant_id, organization_id, invoice_id, status);

CREATE TABLE IF NOT EXISTS public.finance_payment_disputes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  payment_id uuid NOT NULL REFERENCES public.payments(id) ON DELETE RESTRICT,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  intent_id uuid NOT NULL,
  semantic_digest varchar(64) NOT NULL CHECK (semantic_digest ~ '^[0-9a-f]{64}$'),
  amount numeric(15, 2) NOT NULL CHECK (amount > 0),
  currency varchar(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  reason text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 3 AND 1000),
  response_deadline date NULL,
  status varchar(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'upheld', 'rejected', 'withdrawn')),
  opened_by uuid NOT NULL,
  opened_at timestamptz NOT NULL DEFAULT now(),
  resolved_by uuid NULL,
  resolved_at timestamptz NULL,
  resolution_intent_id uuid NULL,
  resolution_digest varchar(64) NULL,
  resolution_reason text NULL CHECK (resolution_reason IS NULL OR char_length(resolution_reason) <= 1000),
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_finance_payment_disputes_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT uq_finance_payment_disputes_resolution_intent UNIQUE (tenant_id, resolution_intent_id),
  CONSTRAINT finance_payment_disputes_resolution_shape CHECK (
    (status = 'open' AND resolved_by IS NULL AND resolved_at IS NULL AND resolution_intent_id IS NULL)
    OR (status <> 'open' AND resolved_by IS NOT NULL AND resolved_at IS NOT NULL
        AND resolution_intent_id IS NOT NULL
        AND (status = 'withdrawn' OR resolved_by <> opened_by))
  )
);

CREATE INDEX IF NOT EXISTS idx_finance_payment_disputes_payment
  ON public.finance_payment_disputes (tenant_id, organization_id, payment_id, status);

CREATE TABLE IF NOT EXISTS public.finance_payment_dispute_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  dispute_id uuid NOT NULL REFERENCES public.finance_payment_disputes(id) ON DELETE RESTRICT,
  version integer NOT NULL CHECK (version >= 1),
  kind varchar(20) NOT NULL CHECK (kind IN ('opened', 'upheld', 'rejected', 'withdrawn')),
  actor_id uuid NOT NULL,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_finance_payment_dispute_events_version UNIQUE (tenant_id, dispute_id, version)
);

CREATE INDEX IF NOT EXISTS idx_finance_payment_dispute_events_dispute
  ON public.finance_payment_dispute_events (dispute_id);

-- Dispute events are append-only facts.
REVOKE UPDATE, DELETE ON public.finance_payment_dispute_events FROM PUBLIC;

ALTER TABLE public.finance_waivers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS finance_waivers_deny_direct ON public.finance_waivers;
CREATE POLICY finance_waivers_deny_direct ON public.finance_waivers
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.finance_waivers FROM anon, authenticated;

ALTER TABLE public.finance_payment_disputes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS finance_payment_disputes_deny_direct ON public.finance_payment_disputes;
CREATE POLICY finance_payment_disputes_deny_direct ON public.finance_payment_disputes
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.finance_payment_disputes FROM anon, authenticated;

ALTER TABLE public.finance_payment_dispute_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS finance_payment_dispute_events_deny_direct ON public.finance_payment_dispute_events;
CREATE POLICY finance_payment_dispute_events_deny_direct ON public.finance_payment_dispute_events
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.finance_payment_dispute_events FROM anon, authenticated;

COMMIT;
