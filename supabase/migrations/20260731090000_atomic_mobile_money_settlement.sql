-- Settle MTN/Airtel fee and owner-subscription payments atomically.
--
-- Before this migration the edge handlers performed separate PostgREST writes:
-- pending payment -> completed, invoice credit/paid, then payment allocation.
-- When the invoice write failed they tried to compensate with another network
-- request that changed completed -> pending. If that compensation errored or
-- matched zero rows, the payment stayed terminal. The provider retry was then
-- acknowledged by the webhook's terminal-state guard while the invoice remained
-- uncredited/unpaid.
--
-- Each function below is one PostgreSQL statement/transaction from PostgREST's
-- perspective. Any invoice or allocation failure raises, so PostgreSQL rolls the
-- payment transition and every preceding write back before the RPC returns an
-- error. Concurrent callbacks are idempotent because only status='pending' can
-- win the payment-row UPDATE.

CREATE OR REPLACE FUNCTION public.settle_mobile_money_fee_payment(
    p_payment_id uuid,
    p_tenant_id uuid,
    p_metadata jsonb,
    p_processed_at timestamptz
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_invoice_id uuid;
    v_amount numeric;
    v_credited_invoice_id uuid;
    v_processed_at timestamptz := COALESCE(p_processed_at, now());
BEGIN
    UPDATE public.payments AS payment
    SET
        status = 'completed',
        metadata = COALESCE(p_metadata, payment.metadata),
        updated_at = v_processed_at
    WHERE payment.id = p_payment_id
      AND payment.tenant_id = p_tenant_id
      AND payment.status = 'pending'
    RETURNING payment.invoice_id, payment.amount
    INTO v_invoice_id, v_amount;

    IF NOT FOUND THEN
        RETURN 'unchanged';
    END IF;

    IF v_invoice_id IS NOT NULL THEN
        -- Reuse the canonical tenant-scoped, terminal-status-aware invoice
        -- increment. A zero-row result is an integrity failure, not success.
        SELECT credited.id
        INTO v_credited_invoice_id
        FROM public.credit_invoice_amount_paid(
            v_invoice_id,
            p_tenant_id,
            v_amount
        ) AS credited;

        IF v_credited_invoice_id IS NULL THEN
            RAISE EXCEPTION USING
                ERRCODE = 'P0001',
                MESSAGE = 'linked fee invoice was missing or not creditable';
        END IF;

        INSERT INTO public.payment_allocations (
            tenant_id,
            payment_id,
            invoice_id,
            amount
        )
        VALUES (
            p_tenant_id,
            p_payment_id,
            v_invoice_id,
            v_amount
        );
    END IF;

    RETURN 'settled';
END;
$$;

CREATE OR REPLACE FUNCTION public.settle_mobile_money_subscription_payment(
    p_payment_id uuid,
    p_tenant_id uuid,
    p_processed_at timestamptz
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_invoice_id uuid;
    v_paid_invoice_id uuid;
    v_processed_at timestamptz := COALESCE(p_processed_at, now());
BEGIN
    UPDATE public.subscription_payments AS payment
    SET
        status = 'completed',
        processed_at = v_processed_at,
        updated_at = v_processed_at
    WHERE payment.id = p_payment_id
      AND payment.tenant_id = p_tenant_id
      AND payment.status = 'pending'
    RETURNING payment.invoice_id
    INTO v_invoice_id;

    IF NOT FOUND THEN
        RETURN 'unchanged';
    END IF;

    IF v_invoice_id IS NOT NULL THEN
        UPDATE public.subscription_invoices AS invoice
        SET
            status = 'paid',
            paid_at = v_processed_at,
            updated_at = v_processed_at
        WHERE invoice.id = v_invoice_id
          AND invoice.tenant_id = p_tenant_id
        RETURNING invoice.id
        INTO v_paid_invoice_id;

        IF v_paid_invoice_id IS NULL THEN
            RAISE EXCEPTION USING
                ERRCODE = 'P0001',
                MESSAGE = 'linked subscription invoice was missing';
        END IF;
    END IF;

    RETURN 'settled';
END;
$$;

-- These SECURITY DEFINER settlement primitives are server-only. The edge
-- handlers authenticate provider callbacks and invoke them with service_role.
REVOKE ALL ON FUNCTION public.settle_mobile_money_fee_payment(
    uuid,
    uuid,
    jsonb,
    timestamptz
) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.settle_mobile_money_subscription_payment(
    uuid,
    uuid,
    timestamptz
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.settle_mobile_money_fee_payment(
    uuid,
    uuid,
    jsonb,
    timestamptz
) TO service_role;
GRANT EXECUTE ON FUNCTION public.settle_mobile_money_subscription_payment(
    uuid,
    uuid,
    timestamptz
) TO service_role;
