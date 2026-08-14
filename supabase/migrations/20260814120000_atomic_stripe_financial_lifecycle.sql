-- Atomically apply Stripe refunds, failed-refund restorations, and disputes to
-- both sides of BrightPath's ledgers.
--
-- The former Edge Function updated payments/subscription_payments first and
-- then updated the linked invoice in a second PostgREST transaction. An isolate
-- termination between those calls permanently split the ledgers because the
-- retry observed the first write and treated the effect as already applied.
--
-- This migration adds a small, tenant-scoped Stripe effect subledger and one
-- service-role-only RPC. The RPC locks the payment, upserts an idempotent effect,
-- computes the change in effective reversal, and updates the payment and invoice
-- before PostgreSQL commits. Any exception rolls the entire operation back.

BEGIN;

CREATE TABLE IF NOT EXISTS public.stripe_financial_effects (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    payment_domain text NOT NULL CHECK (payment_domain IN ('fee', 'subscription')),
    payment_id uuid NOT NULL,
    effect_type text NOT NULL CHECK (effect_type IN (
        'refund_aggregate',
        'refund_failure',
        'dispute'
    )),
    effect_id text NOT NULL,
    active_amount numeric(15, 2) NOT NULL DEFAULT 0 CHECK (active_amount >= 0),
    state text NOT NULL,
    provider_status text,
    failure_reason text,
    last_event_id text NOT NULL,
    created_at timestamptz(6) NOT NULL DEFAULT now(),
    updated_at timestamptz(6) NOT NULL DEFAULT now(),
    CONSTRAINT stripe_financial_effects_identity_key UNIQUE (
        tenant_id,
        payment_domain,
        payment_id,
        effect_type,
        effect_id
    )
);

CREATE INDEX IF NOT EXISTS idx_stripe_financial_effects_payment
    ON public.stripe_financial_effects (
        tenant_id,
        payment_domain,
        payment_id
    );

ALTER TABLE public.stripe_financial_effects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS stripe_financial_effects_service_role
    ON public.stripe_financial_effects;
CREATE POLICY stripe_financial_effects_service_role
    ON public.stripe_financial_effects
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

REVOKE ALL ON TABLE public.stripe_financial_effects
    FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.stripe_financial_effects
    TO service_role;

-- A fully clawed-back payment is neither completed nor refunded. Keep the
-- provider lifecycle explicit while partial disputes remain completed with the
-- exact disputed amount in the effect subledger and payment metadata.
ALTER TABLE public.payments DROP CONSTRAINT IF EXISTS chk_payments_status;
ALTER TABLE public.payments
    ADD CONSTRAINT chk_payments_status
    CHECK (status IN (
        'pending',
        'completed',
        'failed',
        'cancelled',
        'refunded',
        'verified',
        'disputed'
    ));

CREATE OR REPLACE FUNCTION public.apply_stripe_financial_effect(
    p_payment_domain text,
    p_payment_id uuid,
    p_tenant_id uuid,
    p_event_id text,
    p_effect_type text,
    p_effect_id text,
    p_original_amount numeric DEFAULT NULL,
    p_refunded_amount numeric DEFAULT NULL,
    p_dispute_amount numeric DEFAULT NULL,
    p_provider_status text DEFAULT NULL,
    p_failure_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_invoice_id uuid;
    v_source_status text;
    v_payment_status text;
    v_payment_amount numeric;
    v_original_amount numeric;
    v_metadata jsonb := '{}'::jsonb;
    v_seed_refunded numeric := 0;
    v_previous_refunded numeric := 0;
    v_previous_disputed numeric := 0;
    v_previous_effective numeric := 0;
    v_next_refunded numeric := 0;
    v_next_disputed numeric := 0;
    v_next_effective numeric := 0;
    v_delta numeric := 0;
    v_financial_state text;
    v_effective_provider_status text;
    v_invoice_amount_paid numeric;
    v_invoice_total numeric;
    v_invoice_status text;
    v_invoice_currency text;
    v_payment_currency text;
    v_remaining_subscription_coverage numeric;
    v_now timestamptz := now();
BEGIN
    IF p_payment_domain NOT IN ('fee', 'subscription') THEN
        RAISE EXCEPTION USING
            ERRCODE = '22023',
            MESSAGE = 'unsupported Stripe payment domain';
    END IF;
    IF p_effect_type NOT IN ('refund', 'refund_failure', 'dispute') THEN
        RAISE EXCEPTION USING
            ERRCODE = '22023',
            MESSAGE = 'unsupported Stripe financial effect type';
    END IF;
    IF NULLIF(btrim(COALESCE(p_event_id, '')), '') IS NULL
       OR NULLIF(btrim(COALESCE(p_effect_id, '')), '') IS NULL THEN
        RAISE EXCEPTION USING
            ERRCODE = '22023',
            MESSAGE = 'Stripe event and effect ids are required';
    END IF;
    IF p_refunded_amount IS NOT NULL AND p_refunded_amount < 0 THEN
        RAISE EXCEPTION USING
            ERRCODE = '22023',
            MESSAGE = 'Stripe refunded amount cannot be negative';
    END IF;
    IF p_dispute_amount IS NOT NULL AND p_dispute_amount < 0 THEN
        RAISE EXCEPTION USING
            ERRCODE = '22023',
            MESSAGE = 'Stripe disputed amount cannot be negative';
    END IF;
    IF p_effect_type IN ('refund', 'refund_failure')
       AND p_refunded_amount IS NULL THEN
        RAISE EXCEPTION USING
            ERRCODE = '22023',
            MESSAGE = 'authoritative refunded amount is required';
    END IF;
    IF p_effect_type = 'dispute' AND p_dispute_amount IS NULL THEN
        RAISE EXCEPTION USING
            ERRCODE = '22023',
            MESSAGE = 'dispute target amount is required';
    END IF;

    IF p_payment_domain = 'fee' THEN
        SELECT
            payment.invoice_id,
            payment.status,
            payment.amount,
            CASE
                WHEN jsonb_typeof(payment.metadata) = 'object'
                    THEN payment.metadata
                ELSE '{}'::jsonb
            END
        INTO
            v_invoice_id,
            v_source_status,
            v_payment_amount,
            v_metadata
        FROM public.payments AS payment
        WHERE payment.id = p_payment_id
          AND payment.tenant_id = p_tenant_id
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION USING
                ERRCODE = 'P0001',
                MESSAGE = 'Stripe fee payment was not found';
        END IF;
        IF v_source_status NOT IN ('completed', 'refunded', 'disputed') THEN
            RAISE EXCEPTION USING
                ERRCODE = 'P0001',
                MESSAGE = 'Stripe fee payment is not financially settled';
        END IF;

        v_original_amount := v_payment_amount;
        IF COALESCE(v_metadata->>'refunded_amount', '') ~ '^\d+(\.\d{1,2})?$' THEN
            v_seed_refunded := (v_metadata->>'refunded_amount')::numeric;
        END IF;
    ELSE
        SELECT
            payment.invoice_id,
            payment.status,
            payment.amount,
            payment.currency
        INTO
            v_invoice_id,
            v_source_status,
            v_payment_amount,
            v_payment_currency
        FROM public.subscription_payments AS payment
        WHERE payment.id = p_payment_id
          AND payment.tenant_id = p_tenant_id
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION USING
                ERRCODE = 'P0001',
                MESSAGE = 'Stripe subscription payment was not found';
        END IF;
        IF v_source_status NOT IN (
            'completed',
            'refunded',
            'refund_required',
            'disputed'
        ) THEN
            RAISE EXCEPTION USING
                ERRCODE = 'P0001',
                MESSAGE = 'Stripe subscription payment is not financially settled';
        END IF;
        IF p_original_amount IS NULL OR p_original_amount <= 0 THEN
            RAISE EXCEPTION USING
                ERRCODE = '22023',
                MESSAGE = 'subscription original amount is required';
        END IF;

        v_original_amount := p_original_amount;
        IF v_payment_amount > v_original_amount THEN
            RAISE EXCEPTION USING
                ERRCODE = '22023',
                MESSAGE = 'subscription payment exceeds its Stripe capture';
        END IF;
        v_seed_refunded := CASE
            WHEN v_source_status = 'refunded' THEN v_original_amount
            ELSE GREATEST(v_original_amount - v_payment_amount, 0)
        END;
    END IF;

    IF v_original_amount <= 0 THEN
        RAISE EXCEPTION USING
            ERRCODE = '22023',
            MESSAGE = 'Stripe payment amount must be positive';
    END IF;
    IF p_refunded_amount IS NOT NULL
       AND p_refunded_amount > v_original_amount THEN
        RAISE EXCEPTION USING
            ERRCODE = '22023',
            MESSAGE = 'Stripe refunded amount exceeds the payment';
    END IF;

    -- Seed the subledger from the legacy payment representation exactly once.
    -- The payment row lock serializes this insert with every competing webhook.
    INSERT INTO public.stripe_financial_effects (
        tenant_id,
        payment_domain,
        payment_id,
        effect_type,
        effect_id,
        active_amount,
        state,
        provider_status,
        last_event_id
    ) VALUES (
        p_tenant_id,
        p_payment_domain,
        p_payment_id,
        'refund_aggregate',
        'charge_refunds',
        LEAST(v_seed_refunded, v_original_amount),
        CASE WHEN v_seed_refunded > 0 THEN 'active' ELSE 'none' END,
        'legacy_seed',
        p_event_id
    )
    ON CONFLICT (
        tenant_id,
        payment_domain,
        payment_id,
        effect_type,
        effect_id
    ) DO NOTHING;

    SELECT effect.active_amount
    INTO v_previous_refunded
    FROM public.stripe_financial_effects AS effect
    WHERE effect.tenant_id = p_tenant_id
      AND effect.payment_domain = p_payment_domain
      AND effect.payment_id = p_payment_id
      AND effect.effect_type = 'refund_aggregate'
      AND effect.effect_id = 'charge_refunds';

    SELECT COALESCE(sum(effect.active_amount), 0)
    INTO v_previous_disputed
    FROM public.stripe_financial_effects AS effect
    WHERE effect.tenant_id = p_tenant_id
      AND effect.payment_domain = p_payment_domain
      AND effect.payment_id = p_payment_id
      AND effect.effect_type = 'dispute';

    v_previous_effective := LEAST(
        v_original_amount,
        v_previous_refunded + v_previous_disputed
    );

    IF p_refunded_amount IS NOT NULL THEN
        INSERT INTO public.stripe_financial_effects (
            tenant_id,
            payment_domain,
            payment_id,
            effect_type,
            effect_id,
            active_amount,
            state,
            provider_status,
            failure_reason,
            last_event_id,
            updated_at
        ) VALUES (
            p_tenant_id,
            p_payment_domain,
            p_payment_id,
            'refund_aggregate',
            'charge_refunds',
            p_refunded_amount,
            CASE WHEN p_refunded_amount > 0 THEN 'active' ELSE 'none' END,
            p_provider_status,
            p_failure_reason,
            p_event_id,
            v_now
        )
        ON CONFLICT (
            tenant_id,
            payment_domain,
            payment_id,
            effect_type,
            effect_id
        ) DO UPDATE SET
            -- The Edge Function derives this target from Stripe's current
            -- refund objects, not the possibly stale event snapshot. It can
            -- increase after a new refund or decrease after a failure.
            active_amount = EXCLUDED.active_amount,
            state = EXCLUDED.state,
            provider_status = EXCLUDED.provider_status,
            failure_reason = EXCLUDED.failure_reason,
            last_event_id = EXCLUDED.last_event_id,
            updated_at = EXCLUDED.updated_at;
    END IF;

    IF p_effect_type = 'refund_failure' THEN
        INSERT INTO public.stripe_financial_effects (
            tenant_id,
            payment_domain,
            payment_id,
            effect_type,
            effect_id,
            active_amount,
            state,
            provider_status,
            failure_reason,
            last_event_id,
            updated_at
        ) VALUES (
            p_tenant_id,
            p_payment_domain,
            p_payment_id,
            'refund_failure',
            p_effect_id,
            0,
            'failed',
            p_provider_status,
            p_failure_reason,
            p_event_id,
            v_now
        )
        ON CONFLICT (
            tenant_id,
            payment_domain,
            payment_id,
            effect_type,
            effect_id
        ) DO UPDATE SET
            provider_status = EXCLUDED.provider_status,
            failure_reason = EXCLUDED.failure_reason,
            last_event_id = EXCLUDED.last_event_id,
            updated_at = EXCLUDED.updated_at;
    ELSIF p_effect_type = 'dispute' THEN
        INSERT INTO public.stripe_financial_effects (
            tenant_id,
            payment_domain,
            payment_id,
            effect_type,
            effect_id,
            active_amount,
            state,
            provider_status,
            last_event_id,
            updated_at
        ) VALUES (
            p_tenant_id,
            p_payment_domain,
            p_payment_id,
            'dispute',
            p_effect_id,
            p_dispute_amount,
            CASE WHEN p_dispute_amount > 0 THEN 'withdrawn' ELSE 'reinstated' END,
            p_provider_status,
            p_event_id,
            v_now
        )
        ON CONFLICT (
            tenant_id,
            payment_domain,
            payment_id,
            effect_type,
            effect_id
        ) DO UPDATE SET
            -- A delayed evidence/status event must not reopen a terminal
            -- won/lost/warning_closed dispute. Another terminal provider state
            -- is allowed (for example lost -> won after an appeal).
            active_amount = CASE
                WHEN stripe_financial_effects.provider_status IN (
                    'won', 'lost', 'warning_closed'
                ) AND EXCLUDED.provider_status NOT IN (
                    'won', 'lost', 'warning_closed'
                ) THEN stripe_financial_effects.active_amount
                ELSE EXCLUDED.active_amount
            END,
            state = CASE
                WHEN stripe_financial_effects.provider_status IN (
                    'won', 'lost', 'warning_closed'
                ) AND EXCLUDED.provider_status NOT IN (
                    'won', 'lost', 'warning_closed'
                ) THEN stripe_financial_effects.state
                ELSE EXCLUDED.state
            END,
            provider_status = CASE
                WHEN stripe_financial_effects.provider_status IN (
                    'won', 'lost', 'warning_closed'
                ) AND EXCLUDED.provider_status NOT IN (
                    'won', 'lost', 'warning_closed'
                ) THEN stripe_financial_effects.provider_status
                ELSE EXCLUDED.provider_status
            END,
            last_event_id = CASE
                WHEN stripe_financial_effects.provider_status IN (
                    'won', 'lost', 'warning_closed'
                ) AND EXCLUDED.provider_status NOT IN (
                    'won', 'lost', 'warning_closed'
                ) THEN stripe_financial_effects.last_event_id
                ELSE EXCLUDED.last_event_id
            END,
            updated_at = EXCLUDED.updated_at;
    END IF;

    SELECT effect.active_amount
    INTO v_next_refunded
    FROM public.stripe_financial_effects AS effect
    WHERE effect.tenant_id = p_tenant_id
      AND effect.payment_domain = p_payment_domain
      AND effect.payment_id = p_payment_id
      AND effect.effect_type = 'refund_aggregate'
      AND effect.effect_id = 'charge_refunds';

    SELECT COALESCE(sum(effect.active_amount), 0)
    INTO v_next_disputed
    FROM public.stripe_financial_effects AS effect
    WHERE effect.tenant_id = p_tenant_id
      AND effect.payment_domain = p_payment_domain
      AND effect.payment_id = p_payment_id
      AND effect.effect_type = 'dispute';

    IF p_effect_type = 'dispute' THEN
        SELECT effect.provider_status
        INTO v_effective_provider_status
        FROM public.stripe_financial_effects AS effect
        WHERE effect.tenant_id = p_tenant_id
          AND effect.payment_domain = p_payment_domain
          AND effect.payment_id = p_payment_id
          AND effect.effect_type = 'dispute'
          AND effect.effect_id = p_effect_id;
    ELSE
        v_effective_provider_status := p_provider_status;
    END IF;

    v_next_effective := LEAST(
        v_original_amount,
        v_next_refunded + v_next_disputed
    );
    v_delta := v_next_effective - v_previous_effective;

    v_payment_status := CASE
        WHEN v_next_refunded >= v_original_amount THEN 'refunded'
        WHEN v_next_effective >= v_original_amount
          AND v_next_disputed > 0 THEN 'disputed'
        WHEN p_payment_domain = 'subscription'
          AND v_source_status = 'refund_required' THEN 'refund_required'
        ELSE 'completed'
    END;
    v_financial_state := CASE
        WHEN v_next_effective = 0 THEN 'completed'
        WHEN v_next_refunded >= v_original_amount THEN 'refunded'
        WHEN v_next_effective >= v_original_amount
          AND v_next_disputed > 0 THEN 'disputed'
        WHEN v_next_refunded > 0 AND v_next_disputed > 0
            THEN 'partially_refunded_disputed'
        WHEN v_next_disputed > 0 THEN 'partially_disputed'
        ELSE 'partially_refunded'
    END;

    IF p_payment_domain = 'fee' THEN
        IF v_invoice_id IS NOT NULL THEN
            SELECT
                COALESCE(invoice.amount_paid, 0),
                invoice.total_amount
            INTO
                v_invoice_amount_paid,
                v_invoice_total
            FROM public.invoices AS invoice
            WHERE invoice.id = v_invoice_id
              AND invoice.tenant_id = p_tenant_id
            FOR UPDATE;

            IF NOT FOUND THEN
                RAISE EXCEPTION USING
                    ERRCODE = 'P0001',
                    MESSAGE = 'linked Stripe fee invoice was not found';
            END IF;

            v_invoice_amount_paid := v_invoice_amount_paid - v_delta;
            IF v_invoice_amount_paid < 0 THEN
                RAISE EXCEPTION USING
                    ERRCODE = 'P0001',
                    MESSAGE = 'Stripe effect exceeds invoice paid amount';
            END IF;
            v_invoice_status := CASE
                WHEN v_invoice_amount_paid >= v_invoice_total THEN 'paid'
                WHEN v_invoice_amount_paid > 0 THEN 'partial'
                ELSE 'pending'
            END;

            IF v_delta <> 0 THEN
                UPDATE public.invoices AS invoice
                SET
                    amount_paid = v_invoice_amount_paid,
                    balance = v_invoice_total - v_invoice_amount_paid,
                    status = v_invoice_status,
                    updated_at = v_now
                WHERE invoice.id = v_invoice_id
                  AND invoice.tenant_id = p_tenant_id;
            END IF;
        END IF;

        UPDATE public.payments AS payment
        SET
            status = v_payment_status,
            metadata = v_metadata || jsonb_build_object(
                'stripe_event_id', p_event_id,
                'refunded_amount', v_next_refunded,
                'stripe_disputed_amount', v_next_disputed,
                'stripe_financial_state', v_financial_state,
                'stripe_provider_status', v_effective_provider_status
            ),
            updated_at = v_now
        WHERE payment.id = p_payment_id
          AND payment.tenant_id = p_tenant_id;
    ELSE
        UPDATE public.subscription_payments AS payment
        SET
            amount = v_original_amount - v_next_effective,
            status = v_payment_status,
            processed_at = v_now,
            updated_at = v_now
        WHERE payment.id = p_payment_id
          AND payment.tenant_id = p_tenant_id;

        IF v_invoice_id IS NOT NULL AND v_source_status <> 'refund_required' THEN
            SELECT invoice.total_amount, invoice.currency
            INTO v_invoice_total, v_invoice_currency
            FROM public.subscription_invoices AS invoice
            WHERE invoice.id = v_invoice_id
              AND invoice.tenant_id = p_tenant_id
            FOR UPDATE;

            IF NOT FOUND THEN
                RAISE EXCEPTION USING
                    ERRCODE = 'P0001',
                    MESSAGE = 'linked Stripe subscription invoice was not found';
            END IF;
            IF upper(COALESCE(v_invoice_currency, 'USD')) <>
               upper(COALESCE(v_payment_currency, 'USD')) THEN
                RAISE EXCEPTION USING
                    ERRCODE = 'P0001',
                    MESSAGE = 'Stripe subscription currency mismatch';
            END IF;
            IF EXISTS (
                SELECT 1
                FROM public.subscription_payments AS payment
                WHERE payment.invoice_id = v_invoice_id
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
            INTO v_remaining_subscription_coverage
            FROM public.subscription_payments AS payment
            WHERE payment.invoice_id = v_invoice_id
              AND payment.tenant_id = p_tenant_id
              AND payment.status = 'completed'
              AND upper(COALESCE(payment.currency, 'USD')) =
                  upper(COALESCE(v_invoice_currency, 'USD'));

            v_invoice_status := CASE
                WHEN v_remaining_subscription_coverage <= 0 THEN 'refunded'
                WHEN v_remaining_subscription_coverage >= v_invoice_total THEN 'paid'
                ELSE 'partial'
            END;

            UPDATE public.subscription_invoices AS invoice
            SET
                status = v_invoice_status,
                paid_at = CASE
                    WHEN v_invoice_status = 'paid'
                        THEN COALESCE(invoice.paid_at, v_now)
                    ELSE NULL
                END,
                updated_at = v_now
            WHERE invoice.id = v_invoice_id
              AND invoice.tenant_id = p_tenant_id;
        END IF;
    END IF;

    RETURN jsonb_build_object(
        'outcome', CASE WHEN v_delta = 0 THEN 'unchanged' ELSE 'applied' END,
        'payment_status', v_payment_status,
        'invoice_status', v_invoice_status,
        'original_amount', v_original_amount::numeric(15, 2)::text,
        'refunded_amount', v_next_refunded::numeric(15, 2)::text,
        'disputed_amount', v_next_disputed::numeric(15, 2)::text,
        'effective_reversal', v_next_effective::numeric(15, 2)::text,
        'payment_amount',
            (v_original_amount - v_next_effective)::numeric(15, 2)::text,
        'invoice_amount_paid', v_invoice_amount_paid::numeric(15, 2)::text
    );
END;
$$;

REVOKE ALL ON FUNCTION public.apply_stripe_financial_effect(
    text,
    uuid,
    uuid,
    text,
    text,
    text,
    numeric,
    numeric,
    numeric,
    text,
    text
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.apply_stripe_financial_effect(
    text,
    uuid,
    uuid,
    text,
    text,
    text,
    numeric,
    numeric,
    numeric,
    text,
    text
) TO service_role;

COMMIT;
