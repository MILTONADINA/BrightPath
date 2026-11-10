-- BP-FIN-MANUAL-SETTLEMENT-001 (M2, first school portal v1).
-- A cash or bank settlement records the receipt or bank reference it was taken
-- against, the captured date and the evidence (custody) provenance. A reference
-- is unique per tenant, school and payment method (cash and bank are separate
-- namespaces), so a reused reference cannot create a second settlement.
--
-- Scope of the uniqueness key: tenant + school + payment method. The owner has
-- not yet decided the scope (school plus account versus tenant); see the commit
-- note. Rows with a NULL organization_id or a NULL source_reference are not
-- constrained by this key (PostgreSQL treats NULLs as distinct); the settlement
-- service refuses a reused reference in the same serializable transaction.
--
-- Expand-only: three nullable columns on payments, a format check and one unique
-- key. No existing row, column or policy is changed. RLS on payments is unchanged.
BEGIN;

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS source_reference VARCHAR(100),
  ADD COLUMN IF NOT EXISTS captured_date DATE,
  ADD COLUMN IF NOT EXISTS evidence_reference VARCHAR(200);

ALTER TABLE public.payments
  DROP CONSTRAINT IF EXISTS payments_source_reference_check;
ALTER TABLE public.payments
  ADD CONSTRAINT payments_source_reference_check CHECK (
    source_reference IS NULL
    OR source_reference ~ '^[A-Za-z0-9][A-Za-z0-9._/-]{1,98}[A-Za-z0-9]$'
  );

ALTER TABLE public.payments
  DROP CONSTRAINT IF EXISTS payments_source_reference_key;
ALTER TABLE public.payments
  ADD CONSTRAINT payments_source_reference_key
  UNIQUE (tenant_id, organization_id, payment_method, source_reference);

COMMIT;
