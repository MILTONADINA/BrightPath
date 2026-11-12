-- Feature 19 / FR-009 (BP-GLOBAL-AC-006): one explicit ISO 4217 currency per
-- money value; no compiled-in default.
--
-- fee_structures.amount (Decimal(15,2)) had no unit at all, so every consumer
-- borrowed a compiled-in DEFAULT_CURRENCY ('KES'). This adds the fee row's own
-- currency. It is deliberately NULLABLE with NO DEFAULT and NO BACKFILL: an
-- existing fee row's unit was never recorded, and inventing one would
-- reinterpret every obligation issued from it. Backend reads report NULL as
-- unresolved and writes that need the unit refuse with
-- FINANCE.CURRENCY.UNRESOLVED (422) until an administrator records it.
--
-- Static statements only; RLS stays enabled on the table (no policy changes:
-- the existing deny-direct/tenant policies continue to govern every column).

ALTER TABLE public.fee_structures
  ADD COLUMN IF NOT EXISTS currency VARCHAR(3);

ALTER TABLE public.fee_structures
  DROP CONSTRAINT IF EXISTS fee_structures_currency_iso4217_chk;

ALTER TABLE public.fee_structures
  ADD CONSTRAINT fee_structures_currency_iso4217_chk
  CHECK (currency IS NULL OR currency ~ '^[A-Z]{3}$');

COMMENT ON COLUMN public.fee_structures.currency IS
  'FR-009: explicit upper-case ISO 4217 code of amount. NULL = unresolved (legacy row); never defaulted.';

ALTER TABLE public.fee_structures ENABLE ROW LEVEL SECURITY;
