-- Guard credit_invoice_amount_paid against resurrecting a written-off invoice.
--
-- Bug (round-10 finding): the settlement webhooks (mpesa/mtn/airtel/stripe) call
-- this RPC to credit a fee invoice on payment completion. It filtered ONLY on
-- {id, tenant_id} — never status. So this chain silently reversed an admin
-- write-off:
--   1. Parent initiates M-Pesa on a 'pending' invoice → a pending payments row
--      is written but nothing is credited yet.
--   2. Before the payer confirms, an admin cancels/waives the invoice
--      (status='cancelled', amount_paid=0 — allowed by invoice-cancel-guard).
--   3. The payer confirms; the webhook credits via this RPC, which increments
--      amount_paid and the CASE drives status back to 'paid'/'partial' —
--      resurrecting the cancelled/refunded invoice and over-collecting.
--
-- Fix: a POSITIVE credit must not touch a terminal invoice
-- (cancelled/void/refunded). A NEGATIVE amount is a reversal and stays allowed
-- on any status (mirrors backend/src/finance/credit-invoice.ts). The guard lives
-- in the atomic UPDATE ... WHERE so it is race-safe. When the invoice is terminal
-- the UPDATE matches 0 rows and returns no row — the caller treats that like a
-- missing invoice (the money is recorded on the payments row for manual refund/
-- reconciliation, but the write-off is NOT reversed).
-- Idempotent: CREATE OR REPLACE; grants re-asserted defensively.

CREATE OR REPLACE FUNCTION public.credit_invoice_amount_paid(
    p_invoice_id uuid,
    p_tenant_id uuid,
    p_amount numeric
)
RETURNS TABLE (
    id uuid,
    amount_paid numeric,
    total_amount numeric,
    status character varying
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    UPDATE public.invoices AS inv
    SET
        amount_paid = COALESCE(inv.amount_paid, 0) + p_amount,
        status = CASE
            WHEN COALESCE(inv.amount_paid, 0) + p_amount >= inv.total_amount THEN 'paid'
            WHEN COALESCE(inv.amount_paid, 0) + p_amount > 0 THEN 'partial'
            ELSE 'pending'
        END,
        balance = inv.total_amount - (COALESCE(inv.amount_paid, 0) + p_amount),
        updated_at = now()
    WHERE inv.id = p_invoice_id
      AND inv.tenant_id = p_tenant_id
      -- Positive credits cannot resurrect a written-off invoice; reversals may.
      AND (p_amount <= 0 OR inv.status NOT IN ('cancelled', 'void', 'refunded'))
    RETURNING inv.id, inv.amount_paid, inv.total_amount, inv.status;
END;
$$;

-- Re-assert the least-privilege grant (only the service_role used by the edge
-- webhooks may execute this; authenticated clients must not call it directly).
REVOKE ALL ON FUNCTION public.credit_invoice_amount_paid(uuid, uuid, numeric) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.credit_invoice_amount_paid(uuid, uuid, numeric) TO service_role;
