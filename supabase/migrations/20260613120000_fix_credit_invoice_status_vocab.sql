-- Corrective migration for credit_invoice_amount_paid (R10-03).
--
-- The RPC introduced in 20260611120000_credit_invoice_amount_paid_rpc.sql wrote
-- the partial-payment status as 'partially_paid'. That spelling is NOT in the
-- canonical invoice vocabulary enforced one week earlier by
-- 20260604150000_normalize_invoice_status.sql, whose CHECK constraint allows
-- only ('draft','pending','partial','paid','overdue','cancelled','refunded').
-- The canonical contract lives in backend/src/finance/invoice-status.ts
-- (invoiceStatusForPaid): 'partially_paid' is a LEGACY SYNONYM of 'partial'.
--
-- Effect of the bug: every PARTIAL fee payment (instalments / payment plans
-- arriving via the MTN / Airtel / M-Pesa / Stripe webhooks) drove the UPDATE to
-- status = 'partially_paid', which violates invoices_status_check and aborts the
-- whole UPDATE. amount_paid was therefore never incremented even though the
-- provider had collected the money and the payments row read 'completed' —
-- silent under-crediting of the invoice ledger. Full payments wrote 'paid'
-- (allowed) so the bug stayed invisible until a real partial payment occurred.
--
-- Fix: re-create the function with the canonical status, derived from the
-- post-increment amount vs total exactly like invoiceStatusForPaid:
--   paid >= total          -> 'paid'
--   0 < paid < total       -> 'partial'   (was the broken 'partially_paid')
--   paid <= 0              -> 'pending'   (was 'inv.status', which left a stale
--                                          'draft'/whatever instead of the real
--                                          unpaid state after a full reversal)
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
    RETURNING inv.id, inv.amount_paid, inv.total_amount, inv.status;
END;
$$;

-- Re-assert the least-privilege grant (only the service_role used by the edge
-- webhooks may execute this; authenticated clients must not call it directly).
REVOKE ALL ON FUNCTION public.credit_invoice_amount_paid(uuid, uuid, numeric) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.credit_invoice_amount_paid(uuid, uuid, numeric) TO service_role;
