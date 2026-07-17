-- R37: close the subscription-payment double-record race (HIGH, financial).
--
-- recordSubscriptionPayment (backend finance-platform-writes.service.ts) dedups
-- a repeated payment via a findFirst-then-create inside a READ COMMITTED
-- transaction plus a `catch P2002 -> return prior row`, referencing a partial
-- unique index on (tenant_id, invoice_id, payment_reference) WHERE
-- payment_reference IS NOT NULL (subscription-payment-idempotency.helper.ts) —
-- but the index was never created. Two concurrent POST
-- /finance/invoices/:id/payments with the same transactionId both pass the
-- non-locking dedup read (neither sees the other's uncommitted insert) and both
-- INSERT a 'completed' subscription_payments row; with no unique index neither
-- raises P2002 (dead catch), so the coverage aggregate double-counts and flips
-- the invoice to 'paid' on a phantom overpayment — one real payment recorded
-- twice, invoice mis-settled.
--
-- This index makes the dedup authoritative: the loser of the race hits P2002 and
-- the caller returns the winner's payment id. A NULL payment_reference (no
-- transactionId supplied) is exempt (NULLS DISTINCT), matching the catch guard
-- `&& dto.transactionId`.
--
-- NOTE (owner): if any (tenant_id, invoice_id, payment_reference) triple is
-- already duplicated the build fails; pre-launch data is tiny — dedupe first.
CREATE UNIQUE INDEX IF NOT EXISTS uniq_subscription_payment_reference
  ON public.subscription_payments (tenant_id, invoice_id, payment_reference)
  WHERE payment_reference IS NOT NULL;
