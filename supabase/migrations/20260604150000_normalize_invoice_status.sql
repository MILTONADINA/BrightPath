-- Normalize the invoice status vocabulary to a single canonical set and enforce
-- it with a CHECK constraint. The application contract lives in
-- backend/src/finance/invoice-status.ts (INVOICE_STATUSES + normalizeInvoiceStatus).
--
-- Why: the same logical state was spelled multiple ways — 'issued' (created by
-- fee generation) was missed by every outstanding/reconciliation query, and
-- 'partially_paid' (reconciliation) vs 'partial' (payments) each fell outside
-- the other's filters. Both are real bugs that hid unpaid invoices.

-- 1. Backfill legacy / alternate spellings to canonical.
UPDATE public.invoices SET status = 'partial'
  WHERE lower(status) IN ('partially_paid', 'partially-paid');
UPDATE public.invoices SET status = 'pending'
  WHERE lower(status) IN ('issued', 'sent', 'unpaid');
UPDATE public.invoices SET status = 'paid'
  WHERE lower(status) IN ('completed', 'complete', 'settled');
UPDATE public.invoices SET status = 'cancelled'
  WHERE lower(status) IN ('void', 'voided', 'canceled');
UPDATE public.invoices SET status = 'refunded'
  WHERE lower(status) = 'refund';
-- Canonicalize casing for anything already canonical-ish.
UPDATE public.invoices SET status = lower(status)
  WHERE status <> lower(status);

-- 2. Enforce the canonical vocabulary going forward (defense in depth, in
--    addition to the DTO @IsIn validation). A residual non-canonical value
--    fails the ADD (fail-closed) rather than being silently accepted.
ALTER TABLE public.invoices DROP CONSTRAINT IF EXISTS invoices_status_check;
ALTER TABLE public.invoices
  ADD CONSTRAINT invoices_status_check
  CHECK (status IN (
    'draft', 'pending', 'partial', 'paid', 'overdue', 'cancelled', 'refunded'
  ));
