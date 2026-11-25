-- FR-029 / BP-PAYMENT-REFUND-001 (INV-MONEY-014, INV-MONEY-023): a refund
-- fact must name where the value went, and a cash refund must name its payout
-- custody evidence. `ledger_adjustments` already carries tenant_id,
-- organization_id, the composite settlement FK, RLS (deny-direct) and the
-- append-only + one-decision + deferred headroom triggers; this migration adds
-- only the destination columns and extends the frozen-column set of the same
-- transition guard. No trigger is dropped, relaxed or replaced by a weaker
-- body, and nothing is backfilled: every existing row is a
-- credit/waiver/reversal with NULL destination.
--
-- Reversible: drop the three columns (their constraints drop with them) and
-- restore the previous `ledger_adjustments_guard_transition()` body verbatim
-- (it is the same body minus the three new frozen columns).
--
-- V1 vocabulary is the closed set cash | bank (FR-029 CTO-DEFAULT-2026-11-25):
-- `provider_account` and `credit_note` are refused by the constraint, so
-- admitting one requires a reviewed migration alongside a provider refund
-- operation or a production-reachable credit redemption path.
BEGIN;

ALTER TABLE public.ledger_adjustments
  ADD COLUMN IF NOT EXISTS destination_kind varchar(20) NULL,
  ADD COLUMN IF NOT EXISTS destination_ref varchar(200) NULL,
  ADD COLUMN IF NOT EXISTS custody_evidence_ref varchar(200) NULL;

-- A refund names its destination; cash names its payout custody evidence and
-- bank names the destination reference. No other kind carries a destination.
ALTER TABLE public.ledger_adjustments
  DROP CONSTRAINT IF EXISTS ledger_adjustments_destination_shape;
ALTER TABLE public.ledger_adjustments
  ADD CONSTRAINT ledger_adjustments_destination_shape CHECK (
    (kind <> 'refund'
     AND destination_kind IS NULL
     AND destination_ref IS NULL
     AND custody_evidence_ref IS NULL)
    OR (kind = 'refund'
        AND destination_kind IN ('cash', 'bank')
        AND ((destination_kind = 'cash' AND custody_evidence_ref IS NOT NULL)
             OR (destination_kind = 'bank' AND destination_ref IS NOT NULL)))
  );

-- A refund of a provider-settled capture is written only by the admitted
-- provider refund operation, so this manual fact is never origin = 'provider'.
ALTER TABLE public.ledger_adjustments
  DROP CONSTRAINT IF EXISTS ledger_adjustments_refund_origin_shape;
ALTER TABLE public.ledger_adjustments
  ADD CONSTRAINT ledger_adjustments_refund_origin_shape CHECK (
    kind <> 'refund' OR origin <> 'provider'
  );

-- Same append-only, one-decision body as 20261110124523_19_finance_collection_
-- fees_ledger_provider.sql, with the new columns added to the frozen set so a
-- decided refund can never have its destination or custody evidence rewritten.
CREATE OR REPLACE FUNCTION public.ledger_adjustments_guard_transition()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'ledger_adjustments is append-only' USING ERRCODE = '42501';
  END IF;
  IF OLD.status <> 'requested'
     OR NEW.status NOT IN ('applied', 'rejected')
     OR NEW.kind IS DISTINCT FROM OLD.kind
     OR NEW.origin IS DISTINCT FROM OLD.origin
     OR NEW.amount IS DISTINCT FROM OLD.amount
     OR NEW.currency IS DISTINCT FROM OLD.currency
     OR NEW.obligation_id IS DISTINCT FROM OLD.obligation_id
     OR NEW.settlement_id IS DISTINCT FROM OLD.settlement_id
     OR NEW.student_id IS DISTINCT FROM OLD.student_id
     OR NEW.payer_ref IS DISTINCT FROM OLD.payer_ref
     OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
     OR NEW.organization_id IS DISTINCT FROM OLD.organization_id
     OR NEW.requested_by IS DISTINCT FROM OLD.requested_by
     OR NEW.intent_id IS DISTINCT FROM OLD.intent_id
     OR NEW.destination_kind IS DISTINCT FROM OLD.destination_kind
     OR NEW.destination_ref IS DISTINCT FROM OLD.destination_ref
     OR NEW.custody_evidence_ref IS DISTINCT FROM OLD.custody_evidence_ref THEN
    RAISE EXCEPTION 'ledger adjustment facts admit only one decision transition'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.ledger_adjustments_guard_transition() FROM PUBLIC, anon, authenticated;

COMMIT;
