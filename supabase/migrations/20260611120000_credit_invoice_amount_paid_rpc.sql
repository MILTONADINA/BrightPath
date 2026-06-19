-- Atomic invoice crediting RPC for payment webhooks (F-031)
--
-- The MTN and Airtel webhooks previously credited an invoice with a
-- read-then-write sequence (SELECT amount_paid; UPDATE amount_paid = old + amt),
-- which has a race window: two concurrent callbacks for different payments on
-- the same invoice could both read the same old value and one increment would
-- be lost. This function performs the increment atomically inside a single
-- UPDATE on the row, mirroring the backend pattern
-- invoices.updateMany({ data: { amount_paid: { increment } } }).
--
-- Tenant-scoped: the caller must pass the tenant_id resolved from the pending
-- payment, and the UPDATE only matches a row in that tenant — so a forged
-- invoice_id from another tenant cannot be credited.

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
            WHEN COALESCE(inv.amount_paid, 0) + p_amount > 0 THEN 'partially_paid'
            ELSE inv.status
        END,
        balance = inv.total_amount - (COALESCE(inv.amount_paid, 0) + p_amount),
        updated_at = now()
    WHERE inv.id = p_invoice_id
      AND inv.tenant_id = p_tenant_id
    RETURNING inv.id, inv.amount_paid, inv.total_amount, inv.status;
END;
$$;

-- Only the service_role (used by edge functions) may execute this. Revoke the
-- default PUBLIC execute grant so authenticated clients cannot call it directly.
REVOKE ALL ON FUNCTION public.credit_invoice_amount_paid(uuid, uuid, numeric) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.credit_invoice_amount_paid(uuid, uuid, numeric) TO service_role;
