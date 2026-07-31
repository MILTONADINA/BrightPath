-- Preserve provider-confirmed cash when its linked invoice is no longer payable.
--
-- A mobile-money callback can arrive after an administrator cancels/refunds an
-- invoice (or after a replacement subscription payment already paid it).  The
-- provider receipt is still real and must become terminal/idempotent, but the
-- stale callback must neither resurrect the invoice nor allocate cash to it.

BEGIN;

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
    v_invoice_status text;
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
        -- Serialize settlement against invoice lifecycle changes.  If an
        -- administrator won the race and made the invoice terminal, preserve
        -- the provider receipt as unapplied cash for reconciliation/refund.
        SELECT invoice.status
        INTO v_invoice_status
        FROM public.invoices AS invoice
        WHERE invoice.id = v_invoice_id
          AND invoice.tenant_id = p_tenant_id
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION USING
                ERRCODE = 'P0001',
                MESSAGE = 'linked fee invoice was missing';
        END IF;

        IF lower(COALESCE(v_invoice_status, '')) IN (
            'cancelled',
            'void',
            'refunded'
        ) THEN
            UPDATE public.payments AS payment
            SET
                -- Unlinked completed receipts are the canonical unmatched-cash
                -- queue consumed by the reconciliation/refund workflows.
                invoice_id = NULL,
                metadata =
                    CASE
                        WHEN jsonb_typeof(payment.metadata) = 'object'
                            THEN payment.metadata
                        ELSE '{}'::jsonb
                    END
                    || jsonb_build_object(
                        'needs_review', true,
                        'review_reason', 'late_payment_for_terminal_invoice',
                        'original_invoice_id', v_invoice_id,
                        'linked_invoice_status', v_invoice_status
                    )
            WHERE payment.id = p_payment_id
              AND payment.tenant_id = p_tenant_id;

            RETURN 'settled';
        END IF;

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
                MESSAGE = 'linked fee invoice was not creditable';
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
    v_invoice_status text;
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
        SELECT invoice.status
        INTO v_invoice_status
        FROM public.subscription_invoices AS invoice
        WHERE invoice.id = v_invoice_id
          AND invoice.tenant_id = p_tenant_id
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION USING
                ERRCODE = 'P0001',
                MESSAGE = 'linked subscription invoice was missing';
        END IF;

        -- Do not count unapplied cash as subscription revenue.  The explicit
        -- terminal status is the durable refund/reconciliation marker; the RPC
        -- still returns settled so provider retries are acknowledged.
        IF lower(COALESCE(v_invoice_status, '')) IN (
            'paid',
            'cancelled',
            'void',
            'refunded'
        ) THEN
            UPDATE public.subscription_payments AS payment
            SET status = 'refund_required'
            WHERE payment.id = p_payment_id
              AND payment.tenant_id = p_tenant_id;

            RETURN 'settled';
        END IF;

        UPDATE public.subscription_invoices AS invoice
        SET
            status = 'paid',
            paid_at = v_processed_at,
            updated_at = v_processed_at
        WHERE invoice.id = v_invoice_id
          AND invoice.tenant_id = p_tenant_id;
    END IF;

    RETURN 'settled';
END;
$$;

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

COMMIT;
