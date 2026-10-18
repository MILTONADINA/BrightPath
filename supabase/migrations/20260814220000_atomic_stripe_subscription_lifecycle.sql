-- Serialize Stripe subscription reservation, settlement, and refund coverage on
-- the tenant invoice. A terminal paid state is always derived from completed
-- Decimal ledger coverage; stale application writes cannot assert it.

BEGIN;

CREATE OR REPLACE FUNCTION public.guard_subscription_invoice_paid_coverage()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_completed_coverage numeric(15, 2);
BEGIN
    IF lower(COALESCE(NEW.status, '')) <> 'paid' THEN
        NEW.paid_at := NULL;
        RETURN NEW;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.subscription_payments AS payment
        WHERE payment.invoice_id = NEW.id
          AND payment.tenant_id = NEW.tenant_id
          AND payment.status = 'completed'
          AND upper(COALESCE(payment.currency, 'USD')) <>
              upper(COALESCE(NEW.currency, 'USD'))
    ) THEN
        RAISE EXCEPTION USING
            ERRCODE = 'P0001',
            MESSAGE = 'completed subscription payment currency mismatch';
    END IF;

    SELECT COALESCE(sum(payment.amount), 0)
    INTO v_completed_coverage
    FROM public.subscription_payments AS payment
    WHERE payment.invoice_id = NEW.id
      AND payment.tenant_id = NEW.tenant_id
      AND payment.status = 'completed'
      AND upper(COALESCE(payment.currency, 'USD')) =
          upper(COALESCE(NEW.currency, 'USD'));

    IF v_completed_coverage < NEW.total_amount THEN
        NEW.status := 'partial';
        NEW.paid_at := NULL;
    ELSE
        NEW.paid_at := COALESCE(NEW.paid_at, now());
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_subscription_invoice_paid_coverage
    ON public.subscription_invoices;
CREATE TRIGGER guard_subscription_invoice_paid_coverage
BEFORE INSERT OR UPDATE OF status, paid_at, total_amount, currency
ON public.subscription_invoices
FOR EACH ROW
EXECUTE FUNCTION public.guard_subscription_invoice_paid_coverage();

CREATE OR REPLACE FUNCTION public.reserve_stripe_subscription_collection(
    p_invoice_id uuid,
    p_tenant_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_invoice_total numeric(15, 2);
    v_invoice_currency text;
    v_invoice_status text;
    v_completed_coverage numeric(15, 2);
    v_outstanding numeric(15, 2);
    v_payment_id uuid := gen_random_uuid();
    v_payment_reference text;
    v_pending_method text;
    v_pending_amount numeric(15, 2);
    v_pending_currency text;
    v_now timestamptz := now();
BEGIN
    SELECT invoice.total_amount, invoice.currency, invoice.status
    INTO v_invoice_total, v_invoice_currency, v_invoice_status
    FROM public.subscription_invoices AS invoice
    WHERE invoice.id = p_invoice_id
      AND invoice.tenant_id = p_tenant_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('outcome', 'not_found');
    END IF;

    IF lower(COALESCE(v_invoice_status, '')) IN ('cancelled', 'void', 'refunded') THEN
        RETURN jsonb_build_object('outcome', 'not_payable');
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.subscription_payments AS payment
        WHERE payment.invoice_id = p_invoice_id
          AND payment.tenant_id = p_tenant_id
          AND payment.status = 'completed'
          AND upper(COALESCE(payment.currency, 'USD')) <>
              upper(COALESCE(v_invoice_currency, 'USD'))
    ) THEN
        RAISE EXCEPTION USING
            ERRCODE = 'P0001',
            MESSAGE = 'completed subscription payment currency mismatch';
    END IF;

    SELECT COALESCE(sum(payment.amount), 0)
    INTO v_completed_coverage
    FROM public.subscription_payments AS payment
    WHERE payment.invoice_id = p_invoice_id
      AND payment.tenant_id = p_tenant_id
      AND payment.status = 'completed'
      AND upper(COALESCE(payment.currency, 'USD')) =
          upper(COALESCE(v_invoice_currency, 'USD'));

    v_outstanding := v_invoice_total - v_completed_coverage;
    IF v_outstanding <= 0 THEN
        UPDATE public.subscription_invoices AS invoice
        SET
            status = 'paid',
            paid_at = COALESCE(invoice.paid_at, v_now),
            updated_at = v_now
        WHERE invoice.id = p_invoice_id
          AND invoice.tenant_id = p_tenant_id;
        RETURN jsonb_build_object('outcome', 'not_payable');
    END IF;

    -- Repair a legacy stale paid marker before making the underfunded invoice
    -- collectible again. The paid-state trigger prevents new stale markers.
    IF lower(COALESCE(v_invoice_status, '')) = 'paid' THEN
        UPDATE public.subscription_invoices AS invoice
        SET status = 'partial', paid_at = NULL, updated_at = v_now
        WHERE invoice.id = p_invoice_id
          AND invoice.tenant_id = p_tenant_id;
    END IF;

    SELECT
        payment.id,
        payment.payment_reference,
        payment.payment_method,
        payment.amount,
        payment.currency
    INTO
        v_payment_id,
        v_payment_reference,
        v_pending_method,
        v_pending_amount,
        v_pending_currency
    FROM public.subscription_payments AS payment
    WHERE payment.invoice_id = p_invoice_id
      AND payment.tenant_id = p_tenant_id
      AND payment.status = 'pending'
    FOR UPDATE;
    IF FOUND THEN
        IF lower(COALESCE(v_pending_method, '')) = 'card'
           AND v_payment_reference LIKE 'stripe-reservation:%'
           AND length(v_payment_reference) > length('stripe-reservation:') THEN
            RETURN jsonb_build_object(
                'outcome', 'resume',
                'payment_id', v_payment_id,
                'payment_reference', v_payment_reference,
                'reservation_key', substring(
                    v_payment_reference
                    FROM length('stripe-reservation:') + 1
                ),
                'amount', v_pending_amount::numeric(15, 2)::text,
                'currency', upper(COALESCE(v_pending_currency, 'USD'))
            );
        END IF;
        IF lower(COALESCE(v_pending_method, '')) = 'card'
           AND NULLIF(btrim(COALESCE(v_payment_reference, '')), '') IS NOT NULL THEN
            RETURN jsonb_build_object(
                'outcome', 'recover',
                'payment_id', v_payment_id,
                'payment_reference', v_payment_reference,
                'amount', v_pending_amount::numeric(15, 2)::text,
                'currency', upper(COALESCE(v_pending_currency, 'USD'))
            );
        END IF;
        RETURN jsonb_build_object('outcome', 'in_progress');
    END IF;

    v_payment_id := gen_random_uuid();
    v_payment_reference := 'stripe-reservation:' || v_payment_id::text;
    BEGIN
        INSERT INTO public.subscription_payments (
            id,
            tenant_id,
            invoice_id,
            amount,
            currency,
            payment_method,
            payment_reference,
            status,
            created_at,
            updated_at
        ) VALUES (
            v_payment_id,
            p_tenant_id,
            p_invoice_id,
            v_outstanding,
            upper(COALESCE(v_invoice_currency, 'USD')),
            'card',
            v_payment_reference,
            'pending',
            v_now,
            v_now
        );
    EXCEPTION WHEN unique_violation THEN
        RETURN jsonb_build_object('outcome', 'in_progress');
    END;

    RETURN jsonb_build_object(
        'outcome', 'reserved',
        'payment_id', v_payment_id,
        'payment_reference', v_payment_reference,
        'reservation_key', v_payment_id::text,
        'amount', v_outstanding::numeric(15, 2)::text,
        'currency', upper(COALESCE(v_invoice_currency, 'USD'))
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.reconcile_stripe_subscription_payment(
    p_payment_reference text,
    p_from_status text,
    p_status text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_candidate_ids uuid[];
    v_payment_id uuid;
    v_tenant_id uuid;
    v_invoice_id uuid;
    v_payment_currency text;
    v_invoice_currency text;
    v_invoice_status text;
    v_invoice_total numeric(15, 2);
    v_completed_coverage numeric(15, 2);
    v_next_invoice_status text;
    v_next_payment_status text;
    v_now timestamptz := now();
BEGIN
    IF NULLIF(btrim(COALESCE(p_payment_reference, '')), '') IS NULL THEN
        RAISE EXCEPTION USING ERRCODE = '22023',
            MESSAGE = 'Stripe payment reference is required';
    END IF;
    IF p_from_status NOT IN ('pending', 'failed')
       OR p_status NOT IN ('completed', 'failed', 'cancelled') THEN
        RAISE EXCEPTION USING ERRCODE = '22023',
            MESSAGE = 'unsupported Stripe subscription transition';
    END IF;

    SELECT array_agg(payment.id ORDER BY payment.id)
    INTO v_candidate_ids
    FROM public.subscription_payments AS payment
    WHERE payment.payment_reference = p_payment_reference
      AND payment.status = p_from_status;

    IF v_candidate_ids IS NULL THEN
        RETURN jsonb_build_object('applied', false);
    END IF;
    IF cardinality(v_candidate_ids) <> 1 THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001',
            MESSAGE = 'Stripe subscription reference is not unique';
    END IF;
    v_payment_id := v_candidate_ids[1];

    SELECT payment.tenant_id, payment.invoice_id
    INTO v_tenant_id, v_invoice_id
    FROM public.subscription_payments AS payment
    WHERE payment.id = v_payment_id;

    IF v_invoice_id IS NULL THEN
        UPDATE public.subscription_payments AS payment
        SET status = p_status, processed_at = v_now, updated_at = v_now
        WHERE payment.id = v_payment_id
          AND payment.tenant_id = v_tenant_id
          AND payment.status = p_from_status;
        RETURN jsonb_build_object(
            'applied', FOUND,
            'payment_status', p_status,
            'invoice_status', NULL
        );
    END IF;

    -- Every successful settlement and reservation takes this same lock. Stripe
    -- refund effects also lock this invoice before deriving their final status.
    SELECT invoice.total_amount, invoice.currency, invoice.status
    INTO v_invoice_total, v_invoice_currency, v_invoice_status
    FROM public.subscription_invoices AS invoice
    WHERE invoice.id = v_invoice_id
      AND invoice.tenant_id = v_tenant_id
    FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001',
            MESSAGE = 'linked Stripe subscription invoice was not found';
    END IF;

    SELECT payment.currency
    INTO v_payment_currency
    FROM public.subscription_payments AS payment
    WHERE payment.id = v_payment_id
      AND payment.tenant_id = v_tenant_id
      AND payment.status = p_from_status
    FOR UPDATE;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('applied', false);
    END IF;
    IF upper(COALESCE(v_payment_currency, 'USD')) <>
       upper(COALESCE(v_invoice_currency, 'USD')) THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001',
            MESSAGE = 'Stripe subscription currency mismatch';
    END IF;

    IF p_status <> 'completed' THEN
        UPDATE public.subscription_payments AS payment
        SET status = p_status, processed_at = v_now, updated_at = v_now
        WHERE payment.id = v_payment_id
          AND payment.tenant_id = v_tenant_id
          AND payment.status = p_from_status;
        RETURN jsonb_build_object(
            'applied', FOUND,
            'payment_status', p_status,
            'invoice_status', v_invoice_status
        );
    END IF;

    SELECT COALESCE(sum(payment.amount), 0)
    INTO v_completed_coverage
    FROM public.subscription_payments AS payment
    WHERE payment.invoice_id = v_invoice_id
      AND payment.tenant_id = v_tenant_id
      AND payment.status = 'completed'
      AND upper(COALESCE(payment.currency, 'USD')) =
          upper(COALESCE(v_invoice_currency, 'USD'));

    IF lower(COALESCE(v_invoice_status, '')) IN ('cancelled', 'void', 'refunded')
       OR (
          lower(COALESCE(v_invoice_status, '')) = 'paid'
          AND v_completed_coverage >= v_invoice_total
       ) THEN
        v_next_payment_status := 'refund_required';
        UPDATE public.subscription_payments AS payment
        SET status = v_next_payment_status,
            processed_at = v_now,
            updated_at = v_now
        WHERE payment.id = v_payment_id
          AND payment.tenant_id = v_tenant_id
          AND payment.status = p_from_status;
        RETURN jsonb_build_object(
            'applied', FOUND,
            'payment_status', v_next_payment_status,
            'invoice_status', v_invoice_status,
            'completed_coverage', v_completed_coverage::numeric(15, 2)::text
        );
    END IF;

    UPDATE public.subscription_payments AS payment
    SET status = 'completed', processed_at = v_now, updated_at = v_now
    WHERE payment.id = v_payment_id
      AND payment.tenant_id = v_tenant_id
      AND payment.status = p_from_status;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('applied', false);
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.subscription_payments AS payment
        WHERE payment.invoice_id = v_invoice_id
          AND payment.tenant_id = v_tenant_id
          AND payment.status = 'completed'
          AND upper(COALESCE(payment.currency, 'USD')) <>
              upper(COALESCE(v_invoice_currency, 'USD'))
    ) THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001',
            MESSAGE = 'completed subscription payment currency mismatch';
    END IF;

    SELECT COALESCE(sum(payment.amount), 0)
    INTO v_completed_coverage
    FROM public.subscription_payments AS payment
    WHERE payment.invoice_id = v_invoice_id
      AND payment.tenant_id = v_tenant_id
      AND payment.status = 'completed'
      AND upper(COALESCE(payment.currency, 'USD')) =
          upper(COALESCE(v_invoice_currency, 'USD'));

    v_next_invoice_status := CASE
        WHEN v_completed_coverage >= v_invoice_total THEN 'paid'
        ELSE 'partial'
    END;
    UPDATE public.subscription_invoices AS invoice
    SET
        status = v_next_invoice_status,
        paid_at = CASE
            WHEN v_next_invoice_status = 'paid'
                THEN COALESCE(invoice.paid_at, v_now)
            ELSE NULL
        END,
        updated_at = v_now
    WHERE invoice.id = v_invoice_id
      AND invoice.tenant_id = v_tenant_id;

    RETURN jsonb_build_object(
        'applied', true,
        'payment_status', 'completed',
        'invoice_status', v_next_invoice_status,
        'completed_coverage', v_completed_coverage::numeric(15, 2)::text
    );
END;
$$;

REVOKE ALL ON FUNCTION public.guard_subscription_invoice_paid_coverage()
    FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.reserve_stripe_subscription_collection(uuid, uuid)
    FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.reconcile_stripe_subscription_payment(text, text, text)
    FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.reserve_stripe_subscription_collection(uuid, uuid)
    TO service_role;
GRANT EXECUTE ON FUNCTION public.reconcile_stripe_subscription_payment(text, text, text)
    TO service_role;

COMMIT;
