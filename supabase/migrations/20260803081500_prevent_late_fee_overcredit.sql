-- Prevent a delayed MTN/Airtel fee receipt from over-crediting an invoice.
--
-- The provider can confirm payment A after payment B has already reduced the
-- invoice's remaining balance.  The settlement RPC serializes on the invoice,
-- but its previous terminal branch omitted paid invoices and never compared A
-- with the post-lock remaining balance.  It therefore credited and allocated
-- all of A, allowing amount_paid > total_amount and a negative balance.
--
-- Preserve the entire provider-confirmed receipt as completed, unmatched cash
-- when none (or only part) of it can still be applied.  Unmatched completed
-- payments are the existing reconciliation/refund queue.  Do not split the
-- receipt here: payment_allocations has no representation for the unapplied
-- remainder, while reconciliation can deliberately allocate/refund it later.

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
    v_invoice_amount_paid numeric;
    v_invoice_total_amount numeric;
    v_remaining_balance numeric;
    v_review_reason text;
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
        -- The row lock makes the remaining-balance decision atomic with every
        -- other invoice credit.  Read canonical Decimal columns instead of the
        -- nullable/stale balance projection.
        SELECT
            invoice.status,
            COALESCE(invoice.amount_paid, 0),
            invoice.total_amount
        INTO
            v_invoice_status,
            v_invoice_amount_paid,
            v_invoice_total_amount
        FROM public.invoices AS invoice
        WHERE invoice.id = v_invoice_id
          AND invoice.tenant_id = p_tenant_id
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION USING
                ERRCODE = 'P0001',
                MESSAGE = 'linked fee invoice was missing';
        END IF;

        v_remaining_balance :=
            v_invoice_total_amount - v_invoice_amount_paid;

        IF lower(COALESCE(v_invoice_status, '')) IN (
            'paid',
            'cancelled',
            'void',
            'refunded'
        ) OR v_remaining_balance <= 0
          OR v_amount > v_remaining_balance THEN
            v_review_reason := CASE
                WHEN lower(COALESCE(v_invoice_status, '')) IN (
                    'paid',
                    'cancelled',
                    'void',
                    'refunded'
                ) OR v_remaining_balance <= 0
                    THEN 'late_payment_for_terminal_invoice'
                ELSE 'late_payment_exceeds_invoice_balance'
            END;

            UPDATE public.payments AS payment
            SET
                invoice_id = NULL,
                metadata =
                    CASE
                        WHEN jsonb_typeof(payment.metadata) = 'object'
                            THEN payment.metadata
                        ELSE '{}'::jsonb
                    END
                    || jsonb_build_object(
                        'needs_review', true,
                        'review_reason', v_review_reason,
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

REVOKE ALL ON FUNCTION public.settle_mobile_money_fee_payment(
    uuid,
    uuid,
    jsonb,
    timestamptz
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.settle_mobile_money_fee_payment(
    uuid,
    uuid,
    jsonb,
    timestamptz
) TO service_role;

COMMIT;
