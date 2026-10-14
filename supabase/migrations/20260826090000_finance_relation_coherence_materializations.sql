-- INV-CONTRACT-024: service-role finance paths must not let a valid JOIN hide
-- a tenant-owned row whose semantic relations contradict one another.
--
-- This migration deliberately adds predicates/materializations instead of new
-- foreign keys.  The bad states guarded here are same-tenant contradictions
-- that ordinary foreign keys allow: an invoice for another student's school,
-- a term from another year, an item backed by another school's fee, or a
-- payment whose direct/allocation/guardian identities disagree.

BEGIN;

-- INV-TIME-002 / INV-CONTRACT-024: the applied database and every production
-- writer treat invoices.balance as a writer-maintained Decimal. Some generated
-- Prisma baselines still describe it as a stored expression, which makes those
-- writers fail before they can keep the paid/balance pair coherent. Normalize
-- only the generated shape, then reconcile both historical shapes exactly.
DO $$
BEGIN
    IF EXISTS (
      SELECT 1
      FROM pg_catalog.pg_attribute AS attribute
      JOIN pg_catalog.pg_class AS relation
        ON relation.oid = attribute.attrelid
      JOIN pg_catalog.pg_namespace AS namespace
        ON namespace.oid = relation.relnamespace
      WHERE namespace.nspname = 'public'
        AND relation.relname = 'invoices'
        AND attribute.attname = 'balance'
        AND attribute.attnum > 0
        AND NOT attribute.attisdropped
        AND attribute.attgenerated <> ''
    ) THEN
      ALTER TABLE public.invoices ALTER COLUMN balance DROP EXPRESSION;
    END IF;
END;
$$;

UPDATE public.invoices AS invoice
SET balance = invoice.total_amount - COALESCE(invoice.amount_paid, 0)
WHERE invoice.balance IS DISTINCT FROM
  invoice.total_amount - COALESCE(invoice.amount_paid, 0);

-- Replay safety: use IF NOT EXISTS so the table can be created once
-- and then skipped on re-replay.
CREATE TABLE IF NOT EXISTS public.finance_materialization_generations (
    tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
    revision bigint NOT NULL DEFAULT 1 CHECK (revision > 0),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Only enable RLS and revoke if the table was just created (not on re-replay).
-- ON RESTART is a no-op if already enabled, so we always run ENABLE ROW LEVEL SECURITY.
ALTER TABLE public.finance_materialization_generations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.finance_materialization_generations
    FROM PUBLIC, anon, authenticated, service_role;

-- Only insert rows that don't already exist.
INSERT INTO public.finance_materialization_generations (tenant_id)
SELECT tenant.id FROM public.tenants AS tenant
ON CONFLICT (tenant_id) DO NOTHING;

-- Every finance writer in this migration acquires one tenant row before any
-- payment/allocation/invoice row. This common first lock removes the P1/P2/I
-- cycle that row-level ordering alone cannot solve when one writer starts from
-- an invoice and another starts from one of several child payments.
CREATE OR REPLACE FUNCTION public.lock_finance_tenant_writer(
    p_tenant_id uuid
)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    -- Match the canonical Nest finance writers exactly. The advisory key is
    -- the cross-runtime first lock; the generation row below additionally
    -- serializes direct SQL writers and persists snapshot revisions.
    PERFORM pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(
        'brightpath:finance:' || p_tenant_id::text,
        0
      )
    );
    INSERT INTO public.finance_materialization_generations (tenant_id)
    VALUES (p_tenant_id)
    ON CONFLICT (tenant_id) DO NOTHING;

    PERFORM 1
    FROM public.finance_materialization_generations AS generation
    WHERE generation.tenant_id = p_tenant_id
    FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001',
            MESSAGE = 'finance tenant writer lock was unavailable';
    END IF;
END;
$$;

-- A persisted revision is constant-memory and catches every committed insert,
-- update, delete, or tenant move in the relation graph. UUID ordering is not a
-- generation: a new v4 UUID can sort below an old cutoff, so every continuation
-- also presents the revision observed by its first page.
CREATE OR REPLACE FUNCTION public.bump_finance_materialization_generation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_old_tenant uuid := NULLIF(to_jsonb(OLD)->>'tenant_id', '')::uuid;
    v_new_tenant uuid := NULLIF(to_jsonb(NEW)->>'tenant_id', '')::uuid;
BEGIN
    IF v_old_tenant IS NOT NULL THEN
        INSERT INTO public.finance_materialization_generations (
            tenant_id, revision, updated_at
        ) VALUES (v_old_tenant, 1, now())
        ON CONFLICT (tenant_id) DO UPDATE SET
            revision = public.finance_materialization_generations.revision + 1,
            updated_at = now();
    END IF;
    IF v_new_tenant IS NOT NULL AND v_new_tenant IS DISTINCT FROM v_old_tenant THEN
        INSERT INTO public.finance_materialization_generations (
            tenant_id, revision, updated_at
        ) VALUES (v_new_tenant, 1, now())
        ON CONFLICT (tenant_id) DO UPDATE SET
            revision = public.finance_materialization_generations.revision + 1,
            updated_at = now();
    END IF;
    RETURN NULL;
END;
$$;

DO $$
DECLARE
    v_table text;
BEGIN
    FOREACH v_table IN ARRAY ARRAY[
        'organizations', 'profiles', 'students', 'guardians',
        'student_guardians', 'academic_years', 'terms', 'fee_structures',
        'invoices', 'invoice_items', 'payments', 'payment_allocations',
        'credit_notes', 'credit_note_applications', 'refunds'
    ]
    LOOP
        EXECUTE format(
            'DROP TRIGGER IF EXISTS finance_materialization_generation ON public.%I',
            v_table
        );
        EXECUTE format(
            'CREATE TRIGGER finance_materialization_generation '
            'AFTER INSERT OR UPDATE OR DELETE ON public.%I '
            'FOR EACH ROW EXECUTE FUNCTION '
            'public.bump_finance_materialization_generation()',
            v_table
        );
    END LOOP;
END;
$$;

-- Older delayed-capture and authenticated provider writers already detached
-- terminal cash and recorded an exact review reason, but predated the canonical
-- quarantine markers consumed by the privileged reconciliation page. Bind only
-- the known completed/unlinked shapes (including the provider-confirmed cleanup
-- variants), preserve metadata, and use durable updated_at as the discovery
-- timestamp. The predicate makes replay a byte no-op after the first run.
UPDATE public.payments AS payment
SET metadata = CASE
        WHEN jsonb_typeof(payment.metadata) = 'object' THEN payment.metadata
        ELSE '{}'::jsonb
    END || jsonb_build_object(
        'quarantine_kind', 'captured_cash',
        'quarantined_at', payment.updated_at
    )
WHERE payment.status = 'completed'
  AND payment.invoice_id IS NULL
  AND payment.deleted_at IS NULL
  AND payment.metadata->>'needs_review' = 'true'
  AND (
    payment.metadata->>'review_reason' IN (
        'late_payment_for_terminal_invoice',
        'late_payment_exceeds_invoice_balance'
    )
    OR (
      payment.metadata->>'review_reason' IN (
          'provider_completed_invoice_uncreditable',
          'provider_completed_payment_unapplied'
      )
      AND payment.metadata->>'provider_confirmed' = 'true'
    )
    OR (
      payment.metadata->>'review_reason' = 'authenticated_amount_mismatch'
      AND payment.metadata->>'provider' IN ('mpesa', 'airtel', 'mtn')
      AND payment.metadata->'expected_amount' IS NOT NULL
      AND payment.metadata->'callback_amount' IS NOT NULL
    )
  )
  AND payment.metadata->>'quarantine_kind' IS NULL;

-- Bridge the exact durable effect ledger written by the deployed pre-v1 Stripe
-- RPC. That writer reduced the invoice scalar but retained gross payment
-- allocations and numeric metadata, so applying the new relation predicate
-- without this bridge would hide legitimate historical partial reversals.
-- Never derive a reversal from invoice scalars or loose metadata: only one
-- fully checked fee-payment representation plus the durable effect identities
-- is eligible. Ambiguous rows remain untouched and therefore fail closed.
CREATE TEMP TABLE finance_legacy_stripe_effect_bridge
ON COMMIT DROP
AS
SELECT payment.id AS payment_id,
  payment.tenant_id,
  payment.invoice_id,
  payment.amount::numeric(15, 2) AS original_amount,
  effect.refunded_amount::numeric(15, 2) AS refunded_amount,
  effect.disputed_amount::numeric(15, 2) AS disputed_amount,
  (
    payment.amount - LEAST(
      payment.amount,
      effect.refunded_amount + effect.disputed_amount
    )
  )::numeric(15, 2) AS net_amount,
  effect.event_id,
  CASE
    WHEN effect.refunded_amount >= payment.amount THEN 'refunded'
    WHEN LEAST(
      payment.amount,
      effect.refunded_amount + effect.disputed_amount
    ) >= payment.amount AND effect.disputed_amount > 0 THEN 'disputed'
    ELSE 'completed'
  END AS payment_status,
  CASE
    WHEN effect.refunded_amount + effect.disputed_amount = 0 THEN 'completed'
    WHEN effect.refunded_amount >= payment.amount THEN 'refunded'
    WHEN LEAST(
      payment.amount,
      effect.refunded_amount + effect.disputed_amount
    ) >= payment.amount AND effect.disputed_amount > 0 THEN 'disputed'
    WHEN effect.refunded_amount > 0 AND effect.disputed_amount > 0
      THEN 'partially_refunded_disputed'
    WHEN effect.disputed_amount > 0 THEN 'partially_disputed'
    ELSE 'partially_refunded'
  END AS financial_state
FROM public.payments AS payment
JOIN public.invoices AS invoice
  ON invoice.id = payment.invoice_id
CROSS JOIN LATERAL (
  SELECT
    count(*) AS row_count,
    count(*) FILTER (
      WHERE ledger.effect_type = 'refund_aggregate'
        AND ledger.effect_id = 'charge_refunds'
    ) AS refund_row_count,
    COALESCE(max(ledger.active_amount) FILTER (
      WHERE ledger.effect_type = 'refund_aggregate'
        AND ledger.effect_id = 'charge_refunds'
    ), 0) AS refunded_amount,
    COALESCE(sum(ledger.active_amount) FILTER (
      WHERE ledger.effect_type = 'dispute'
    ), 0) AS disputed_amount,
    max(ledger.last_event_id) AS event_id,
    bool_and(
      ledger.active_amount >= 0
      AND ledger.active_amount <= payment.amount
      AND COALESCE(ledger.effect_id, '') <> ''
      AND COALESCE(ledger.last_event_id, '') <> ''
      AND CASE ledger.effect_type
        WHEN 'refund_aggregate' THEN
          ledger.effect_id = 'charge_refunds'
          AND ledger.state = CASE
            WHEN ledger.active_amount > 0 THEN 'active' ELSE 'none' END
        WHEN 'refund_failure' THEN
          ledger.active_amount = 0 AND ledger.state = 'failed'
        WHEN 'dispute' THEN
          ledger.state = CASE
            WHEN ledger.active_amount > 0 THEN 'withdrawn' ELSE 'reinstated' END
        ELSE false
      END
    ) AS exact_rows
  FROM public.stripe_financial_effects AS ledger
  WHERE ledger.tenant_id = payment.tenant_id
    AND ledger.payment_domain = 'fee'
    AND ledger.payment_id = payment.id
) AS effect
CROSS JOIN LATERAL (
  SELECT count(*) AS row_count,
    COALESCE(sum(allocation.amount), 0) AS allocated_amount,
    bool_and(
      allocation.tenant_id = payment.tenant_id
      AND allocation.invoice_id = payment.invoice_id
      AND allocation.amount > 0
    ) AS exact_rows
  FROM public.payment_allocations AS allocation
  WHERE allocation.payment_id = payment.id
) AS allocation
CROSS JOIN LATERAL (
  SELECT CASE
    WHEN jsonb_typeof(payment.metadata->'invoice_allocations') = 'array'
      THEN payment.metadata->'invoice_allocations'
    ELSE '[]'::jsonb
  END AS invoice_allocations
) AS metadata_shape
WHERE payment.payment_method = 'stripe'
  AND payment.invoice_id IS NOT NULL
  AND payment.deleted_at IS NULL
  AND payment.amount > 0
  AND payment.amount = payment.amount::numeric(15, 2)
  AND payment.status IN ('completed', 'refunded', 'disputed')
  AND invoice.tenant_id = payment.tenant_id
  AND invoice.student_id = payment.student_id
  AND upper(COALESCE(invoice.currency, '')) =
    upper(COALESCE(payment.currency, ''))
  AND jsonb_typeof(COALESCE(payment.metadata, '{}'::jsonb)) = 'object'
  AND NOT (COALESCE(payment.metadata, '{}'::jsonb) ?| ARRAY[
    'stripe_financial_version', 'manual_refund_version',
    'manual_refund_representation', 'manual_refunded_amount',
    'manual_refund_allocations', 'overpayment_allocation'
  ])
  AND effect.row_count > 0
  AND effect.refund_row_count = 1
  AND effect.exact_rows
  AND effect.refunded_amount <= payment.amount
  AND effect.disputed_amount <= payment.amount
  AND effect.refunded_amount + effect.disputed_amount <= payment.amount
  AND effect.event_id IS NOT NULL
  AND (
    (
      allocation.row_count = 1
      AND allocation.exact_rows
      AND allocation.allocated_amount = payment.amount
      AND NOT (payment.metadata ? 'invoice_allocations')
    )
    OR (
      allocation.row_count = 0
      AND NOT (payment.metadata ? 'invoice_allocations')
    )
    OR (
      allocation.row_count = 0
      AND jsonb_array_length(metadata_shape.invoice_allocations) = 1
      AND ARRAY(
        SELECT key
        FROM jsonb_object_keys(CASE
          WHEN jsonb_typeof(metadata_shape.invoice_allocations->0) = 'object'
            THEN metadata_shape.invoice_allocations->0
          ELSE '{}'::jsonb
        END) AS key ORDER BY key
      ) = ARRAY['amount', 'invoice_id']::text[]
      AND metadata_shape.invoice_allocations->0->>'invoice_id' =
        payment.invoice_id::text
      AND jsonb_typeof(
        metadata_shape.invoice_allocations->0->'amount'
      ) = 'string'
      AND metadata_shape.invoice_allocations->0->>'amount' =
        payment.amount::numeric(15, 2)::text
    )
  );

DELETE FROM public.payment_allocations AS allocation
USING finance_legacy_stripe_effect_bridge AS bridge
WHERE allocation.payment_id = bridge.payment_id;

INSERT INTO public.payment_allocations (
  tenant_id, payment_id, invoice_id, amount
)
SELECT bridge.tenant_id, bridge.payment_id, bridge.invoice_id,
  bridge.net_amount
FROM finance_legacy_stripe_effect_bridge AS bridge
WHERE bridge.net_amount > 0;

UPDATE public.payments AS payment
SET status = bridge.payment_status,
  metadata = (
    COALESCE(payment.metadata, '{}'::jsonb) - 'invoice_allocations'
  ) || jsonb_build_object(
    'stripe_financial_version', 'v1',
    'stripe_event_id', bridge.event_id,
    'stripe_original_amount', bridge.original_amount::text,
    'refunded_amount', bridge.refunded_amount::text,
    'stripe_disputed_amount', bridge.disputed_amount::text,
    'stripe_financial_state', bridge.financial_state
  )
FROM finance_legacy_stripe_effect_bridge AS bridge
WHERE payment.id = bridge.payment_id
  AND payment.tenant_id = bridge.tenant_id;

-- One processed refund may mint at most one live credit-note asset. Applying
-- this migration to a legacy duplicate must stop for review; silently choosing
-- either asset would preserve double-spendable value.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.credit_notes AS credit_note
    WHERE credit_note.refund_id IS NOT NULL
      AND credit_note.deleted_at IS NULL
    GROUP BY credit_note.refund_id
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '23505',
      MESSAGE = 'duplicate live credit notes reference one refund';
  END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS credit_notes_one_live_asset_per_refund_idx
  ON public.credit_notes (refund_id)
  WHERE refund_id IS NOT NULL AND deleted_at IS NULL;

CREATE OR REPLACE FUNCTION public.finance_invoice_core_is_coherent(
    p_invoice_id uuid,
    p_tenant_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.invoices AS invoice
        JOIN public.students AS student
          ON student.id = invoice.student_id
        JOIN public.organizations AS organization
          ON organization.id = student.organization_id
        JOIN public.academic_years AS academic_year
          ON academic_year.id = invoice.academic_year_id
        WHERE invoice.id = p_invoice_id
          AND invoice.tenant_id = p_tenant_id
          AND student.tenant_id = p_tenant_id
          AND organization.tenant_id = p_tenant_id
          AND academic_year.tenant_id = p_tenant_id
          AND upper(COALESCE(invoice.currency, '')) ~ '^[A-Z]{3}$'
          -- Scalar money is part of the relation proof. A valid join must not
          -- publish an overpaid, negative-balance, or arithmetically invented
          -- invoice, even when it has no payment constituents yet.
          AND invoice.subtotal IS NOT NULL
          AND invoice.subtotal >= 0
          AND invoice.discount_amount IS NOT NULL
          AND invoice.discount_amount >= 0
          AND invoice.discount_amount <= invoice.subtotal
          AND invoice.total_amount >= 0
          AND invoice.total_amount =
              invoice.subtotal - invoice.discount_amount
          AND (
              invoice.total_amount > 0
              OR (
                  invoice.subtotal = 0
                  AND invoice.discount_amount = 0
              )
          )
          AND invoice.amount_paid IS NOT NULL
          AND invoice.amount_paid >= 0
          AND invoice.amount_paid <= invoice.total_amount
          AND invoice.balance IS NOT NULL
          AND invoice.balance = invoice.total_amount - invoice.amount_paid
          -- Pending versus overdue is operator/job-managed and is not a
          -- universal due-date equation: imports may deliberately create a
          -- past-due pending invoice. The invariant shared with Nest is the
          -- exact money class, including zeroed terminal lifecycle rows.
          AND (
            (invoice.total_amount > 0
              AND invoice.amount_paid = invoice.total_amount
              AND invoice.status = 'paid')
            OR (
              invoice.total_amount > 0
              AND invoice.amount_paid > 0
              AND invoice.amount_paid < invoice.total_amount
              AND invoice.status = 'partial'
            )
            OR (
              invoice.amount_paid = 0
              AND (
                (invoice.total_amount = 0 AND invoice.status IN (
                  'draft', 'pending', 'overdue', 'cancelled', 'refunded', 'paid'
                ))
                OR (invoice.total_amount > 0 AND invoice.status IN (
                  'draft', 'pending', 'overdue', 'cancelled', 'refunded'
                ))
              )
            )
          )
          AND (
              invoice.organization_id IS NULL
              OR invoice.organization_id = student.organization_id
          )
          AND (
              student.profile_id IS NULL
              OR EXISTS (
                  SELECT 1
                  FROM public.profiles AS profile
                  WHERE profile.id = student.profile_id
                    AND profile.tenant_id = p_tenant_id
              )
          )
          AND (
              invoice.term_id IS NULL
              OR EXISTS (
                  SELECT 1
                  FROM public.terms AS term
                  WHERE term.id = invoice.term_id
                    AND term.tenant_id = p_tenant_id
                    AND term.academic_year_id = invoice.academic_year_id
              )
          )
          AND NOT EXISTS (
              SELECT 1
              FROM public.invoice_items AS item
              LEFT JOIN public.fee_structures AS fee
                ON fee.id = item.fee_structure_id
              WHERE item.invoice_id = invoice.id
                AND (
                    item.tenant_id IS DISTINCT FROM p_tenant_id
                    OR COALESCE(item.quantity, 1) <= 0
                    OR item.unit_price IS NULL
                    OR item.unit_price < 0
                    OR item.amount IS NULL
                    OR item.amount < 0
                    OR item.amount <>
                      COALESCE(item.quantity, 1) * item.unit_price
                    OR (
                        item.fee_structure_id IS NOT NULL
                        AND (
                            fee.id IS NULL
                            OR fee.tenant_id IS DISTINCT FROM p_tenant_id
                            OR fee.academic_year_id IS DISTINCT FROM
                                invoice.academic_year_id
                            OR (
                                fee.organization_id IS NOT NULL
                                AND fee.organization_id IS DISTINCT FROM
                                    student.organization_id
                            )
                        )
                    )
                )
          )
          AND (
              NOT EXISTS (
                SELECT 1 FROM public.invoice_items AS item
                WHERE item.invoice_id = invoice.id
              )
              OR invoice.subtotal = (
                SELECT sum(item.amount)
                FROM public.invoice_items AS item
                WHERE item.invoice_id = invoice.id
              )
          )
    );
$$;

-- JSON money is parsed through one total function so malformed provider or
-- metadata values become NULL. Predicate correctness must never depend on
-- PostgreSQL choosing a particular Boolean short-circuit order.
CREATE OR REPLACE FUNCTION public.finance_jsonb_exact_money(
    p_value jsonb
)
RETURNS numeric
LANGUAGE sql
IMMUTABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT CASE
      WHEN jsonb_typeof(p_value) = 'string'
        AND p_value #>> '{}' ~ '^(?:0|[1-9][0-9]*)\.[0-9]{2}$'
      THEN (p_value #>> '{}')::numeric
      ELSE NULL
    END;
$$;

CREATE OR REPLACE FUNCTION public.finance_jsonb_array(
    p_value jsonb
)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT CASE
      WHEN jsonb_typeof(p_value) = 'array' THEN p_value
      ELSE '[]'::jsonb
    END;
$$;

CREATE OR REPLACE FUNCTION public.finance_jsonb_object(
    p_value jsonb
)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT CASE
      WHEN jsonb_typeof(p_value) = 'object' THEN p_value
      ELSE '{}'::jsonb
    END;
$$;

-- Canonical Stripe effects preserve the provider's gross captured amount on
-- payments.amount while the invoice allocation shrinks to exact net cash.
-- Enter this branch only for the versioned writer marker; arbitrary legacy or
-- non-Stripe refunded_amount metadata must remain under the gross proof.
CREATE OR REPLACE FUNCTION public.finance_stripe_effect_is_coherent(
    p_payment_id uuid,
    p_tenant_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    WITH parsed AS MATERIALIZED (
      SELECT payment.id, payment.amount, payment.status, payment.metadata,
        CASE WHEN jsonb_typeof(
            payment.metadata->'stripe_original_amount'
          ) = 'string' AND payment.metadata->>'stripe_original_amount' ~
            '^(?:0|[1-9][0-9]*)\.[0-9]{2}$'
          THEN (payment.metadata->>'stripe_original_amount')::numeric
          ELSE NULL END AS original,
        CASE WHEN jsonb_typeof(
            payment.metadata->'refunded_amount'
          ) = 'string' AND payment.metadata->>'refunded_amount' ~
            '^(?:0|[1-9][0-9]*)\.[0-9]{2}$'
          THEN (payment.metadata->>'refunded_amount')::numeric
          ELSE NULL END AS refunded,
        CASE WHEN jsonb_typeof(
            payment.metadata->'stripe_disputed_amount'
          ) = 'string' AND payment.metadata->>'stripe_disputed_amount' ~
            '^(?:0|[1-9][0-9]*)\.[0-9]{2}$'
          THEN (payment.metadata->>'stripe_disputed_amount')::numeric
          ELSE NULL END AS disputed,
        CASE
          WHEN jsonb_typeof(
            payment.metadata->'manual_refunded_amount'
          ) = 'string'
            AND payment.metadata->>'manual_refunded_amount' ~
              '^(?:0|[1-9][0-9]*)\.[0-9]{2}$'
          THEN (payment.metadata->>'manual_refunded_amount')::numeric
          ELSE 0
        END AS manually_refunded
      FROM public.payments AS payment
      WHERE payment.id = p_payment_id
        AND payment.tenant_id = p_tenant_id
        AND payment.payment_method = 'stripe'
        AND jsonb_typeof(payment.metadata) = 'object'
        AND jsonb_typeof(payment.metadata->'stripe_financial_version') = 'string'
        AND payment.metadata->>'stripe_financial_version' = 'v1'
        AND jsonb_typeof(payment.metadata->'stripe_event_id') = 'string'
        AND COALESCE(payment.metadata->>'stripe_event_id', '') <> ''
        AND jsonb_typeof(payment.metadata->'stripe_original_amount') = 'string'
        AND jsonb_typeof(payment.metadata->'refunded_amount') = 'string'
        AND jsonb_typeof(payment.metadata->'stripe_disputed_amount') = 'string'
        AND jsonb_typeof(payment.metadata->'stripe_financial_state') = 'string'
        AND payment.metadata->>'stripe_original_amount' ~
          '^(?:0|[1-9][0-9]*)\.[0-9]{2}$'
        AND payment.metadata->>'refunded_amount' ~
          '^(?:0|[1-9][0-9]*)\.[0-9]{2}$'
        AND payment.metadata->>'stripe_disputed_amount' ~
          '^(?:0|[1-9][0-9]*)\.[0-9]{2}$'
        AND COALESCE(payment.metadata->>'stripe_financial_state', '') IN (
          'completed', 'refunded', 'disputed',
          'partially_refunded_disputed', 'partially_disputed',
          'partially_refunded'
        )
    ),
    derived AS MATERIALIZED (
      SELECT parsed.*,
        LEAST(parsed.original, parsed.refunded + parsed.disputed) AS
          provider_effective,
        LEAST(
          parsed.original,
          parsed.refunded + parsed.disputed + parsed.manually_refunded
        ) AS effective,
        parsed.original - LEAST(
          parsed.original,
          parsed.refunded + parsed.disputed + parsed.manually_refunded
        ) AS net
      FROM parsed
      WHERE parsed.original = parsed.amount
        AND parsed.original > 0
        AND parsed.refunded >= 0
        AND parsed.refunded <= parsed.original
        AND parsed.disputed >= 0
        AND parsed.disputed <= parsed.original
        AND parsed.manually_refunded >= 0
        AND parsed.refunded + parsed.disputed + parsed.manually_refunded <=
          parsed.original
    )
    SELECT EXISTS (
      SELECT 1
      FROM derived
      WHERE derived.status = CASE
          WHEN derived.refunded + derived.manually_refunded >=
            derived.original THEN 'refunded'
          WHEN derived.effective >= derived.original
            AND derived.disputed > 0 THEN 'disputed'
          ELSE 'completed'
        END
        AND derived.metadata->>'stripe_financial_state' = CASE
          WHEN derived.effective = 0 THEN 'completed'
          WHEN derived.refunded + derived.manually_refunded >=
            derived.original THEN 'refunded'
          WHEN derived.effective >= derived.original
            AND derived.disputed > 0 THEN 'disputed'
          WHEN derived.refunded + derived.manually_refunded > 0
            AND derived.disputed > 0
            THEN 'partially_refunded_disputed'
          WHEN derived.disputed > 0 THEN 'partially_disputed'
          ELSE 'partially_refunded'
        END
        AND (
          (derived.metadata->>'manual_refund_representation' = 'direct_v1'
            AND NOT EXISTS (
              SELECT 1 FROM public.payment_allocations AS allocation
              WHERE allocation.payment_id = derived.id
            ))
          OR (
            derived.metadata->>'manual_refund_representation' IS DISTINCT
              FROM 'direct_v1'
            AND (
              SELECT COALESCE(sum(allocation.amount), 0)
              FROM public.payment_allocations AS allocation
              WHERE allocation.payment_id = derived.id
            ) = derived.net
            AND (
              (derived.net = 0 AND NOT EXISTS (
                SELECT 1 FROM public.payment_allocations AS allocation
                WHERE allocation.payment_id = derived.id
              ))
              OR (derived.net > 0 AND EXISTS (
                SELECT 1 FROM public.payment_allocations AS allocation
                WHERE allocation.payment_id = derived.id
              ))
            )
          )
        )
    );
$$;

-- Manual reversals retain gross captured cash on the payment and store the
-- exact cumulative debit per invoice. The representation discriminator makes
-- it possible to distinguish a table allocation already shrunk to net cash,
-- a legacy direct credit, and a metadata split whose gross caps remain intact.
CREATE OR REPLACE FUNCTION public.finance_manual_refund_is_coherent(
    p_payment_id uuid,
    p_tenant_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    WITH payment_row AS MATERIALIZED (
      SELECT payment.*,
        COALESCE(payment.metadata, '{}'::jsonb) AS safe_metadata,
        CASE
          WHEN payment.payment_method = 'stripe'
            AND payment.metadata->>'stripe_financial_version' = 'v1'
            AND jsonb_typeof(payment.metadata->'refunded_amount') = 'string'
            AND payment.metadata->>'refunded_amount' ~
              '^(?:0|[1-9][0-9]*)\.[0-9]{2}$'
          THEN (payment.metadata->>'refunded_amount')::numeric
          ELSE 0
        END AS provider_refunded,
        CASE
          WHEN payment.payment_method = 'stripe'
            AND payment.metadata->>'stripe_financial_version' = 'v1'
            AND jsonb_typeof(
              payment.metadata->'stripe_disputed_amount'
            ) = 'string'
            AND payment.metadata->>'stripe_disputed_amount' ~
              '^(?:0|[1-9][0-9]*)\.[0-9]{2}$'
          THEN (payment.metadata->>'stripe_disputed_amount')::numeric
          ELSE 0
        END AS provider_disputed
      FROM public.payments AS payment
      WHERE payment.id = p_payment_id
        AND payment.tenant_id = p_tenant_id
        AND (
          (
            payment.payment_method = 'stripe'
            AND payment.metadata->>'stripe_financial_version' = 'v1'
            AND public.finance_stripe_effect_is_coherent(
              payment.id,
              p_tenant_id
            )
          )
          OR NOT (COALESCE(payment.metadata, '{}'::jsonb) ?| ARRAY[
            'stripe_financial_version', 'stripe_original_amount',
            'refunded_amount', 'stripe_disputed_amount',
            'stripe_financial_state'
          ])
        )
    ),
    parsed AS MATERIALIZED (
      SELECT payment_row.*,
        CASE
          WHEN jsonb_typeof(
            payment_row.safe_metadata->'manual_refunded_amount'
          ) = 'string'
            AND payment_row.safe_metadata->>'manual_refunded_amount' ~
              '^(?:0|[1-9][0-9]*)\.[0-9]{2}$'
          THEN (
            payment_row.safe_metadata->>'manual_refunded_amount'
          )::numeric
          ELSE NULL
        END AS manual_refunded
      FROM payment_row
    )
    SELECT EXISTS (
      SELECT 1
      FROM parsed
      WHERE (
        NOT (
          parsed.safe_metadata ?| ARRAY[
            'manual_refund_version', 'manual_refund_representation',
            'manual_refund_allocations'
          ]
          OR (
            parsed.safe_metadata ? 'manual_refunded_amount'
            AND parsed.safe_metadata->>'overpayment_debit_version'
              IS DISTINCT FROM 'v1'
          )
        )
        OR (
          jsonb_typeof(
            parsed.safe_metadata->'manual_refund_version'
          ) = 'string'
          AND parsed.safe_metadata->>'manual_refund_version' = 'v1'
          AND jsonb_typeof(
            parsed.safe_metadata->'manual_refund_representation'
          ) = 'string'
          AND parsed.safe_metadata->>'manual_refund_representation' IN (
            'direct_v1', 'metadata_v1', 'table_v1'
          )
          AND parsed.manual_refunded > 0
          AND parsed.manual_refunded + parsed.provider_refunded +
            parsed.provider_disputed <= parsed.amount
          AND jsonb_typeof(
            parsed.safe_metadata->'manual_refund_allocations'
          ) = 'array'
          AND jsonb_array_length(public.finance_jsonb_array(
            parsed.safe_metadata->'manual_refund_allocations'
          )) > 0
          AND NOT EXISTS (
            SELECT 1
            FROM jsonb_array_elements(public.finance_jsonb_array(
              parsed.safe_metadata->'manual_refund_allocations'
            )) WITH ORDINALITY AS entry(value, ordinal)
            WHERE CASE
              WHEN jsonb_typeof(entry.value) <> 'object' THEN true
              ELSE
                ARRAY(
                  SELECT key FROM jsonb_object_keys(entry.value) AS key
                  ORDER BY key
                ) <> ARRAY['amount', 'invoice_id']::text[]
                OR jsonb_typeof(entry.value->'invoice_id') <> 'string'
                OR public.finance_jsonb_exact_money(
                  entry.value->'amount'
                ) IS NULL
                OR public.finance_jsonb_exact_money(
                  entry.value->'amount'
                ) <= 0
                OR NOT EXISTS (
                  SELECT 1
                  FROM public.invoices AS invoice
                  WHERE invoice.id::text = entry.value->>'invoice_id'
                    AND invoice.tenant_id = p_tenant_id
                    AND invoice.student_id = parsed.student_id
                    AND upper(COALESCE(invoice.currency, '')) =
                      upper(COALESCE(parsed.currency, ''))
                    AND public.finance_invoice_core_is_coherent(
                      invoice.id,
                      p_tenant_id
                    )
                )
              END
          )
          AND jsonb_array_length(public.finance_jsonb_array(
            parsed.safe_metadata->'manual_refund_allocations'
          )) = (
            SELECT count(DISTINCT entry.value->>'invoice_id')
            FROM jsonb_array_elements(public.finance_jsonb_array(
              parsed.safe_metadata->'manual_refund_allocations'
            )) AS entry(value)
          )
          AND NOT EXISTS (
            SELECT 1
            FROM jsonb_array_elements(public.finance_jsonb_array(
              parsed.safe_metadata->'manual_refund_allocations'
            )) WITH ORDINALITY AS left_entry(value, ordinal)
            JOIN jsonb_array_elements(public.finance_jsonb_array(
              parsed.safe_metadata->'manual_refund_allocations'
            )) WITH ORDINALITY AS right_entry(value, ordinal)
              ON left_entry.ordinal < right_entry.ordinal
            WHERE left_entry.value->>'invoice_id' >=
              right_entry.value->>'invoice_id'
          )
          AND (
            SELECT sum(public.finance_jsonb_exact_money(
              entry.value->'amount'
            ))
            FROM jsonb_array_elements(public.finance_jsonb_array(
              parsed.safe_metadata->'manual_refund_allocations'
            )) AS entry(value)
          ) = parsed.manual_refunded
          AND parsed.status = CASE
            WHEN parsed.manual_refunded + parsed.provider_refunded >=
              parsed.amount THEN 'refunded'
            WHEN LEAST(
              parsed.amount,
              parsed.manual_refunded + parsed.provider_refunded +
                parsed.provider_disputed
            ) >= parsed.amount AND parsed.provider_disputed > 0
              THEN 'disputed'
            ELSE 'completed'
          END
          AND CASE parsed.safe_metadata->>'manual_refund_representation'
            WHEN 'direct_v1' THEN
              parsed.invoice_id IS NOT NULL
              AND NOT (parsed.safe_metadata ? 'invoice_allocations')
              AND NOT EXISTS (
                SELECT 1 FROM public.payment_allocations AS allocation
                WHERE allocation.payment_id = parsed.id
              )
              AND jsonb_array_length(public.finance_jsonb_array(
                parsed.safe_metadata->'manual_refund_allocations'
              )) = 1
              AND parsed.safe_metadata->'manual_refund_allocations'
                ->0->>'invoice_id' = parsed.invoice_id::text
            WHEN 'metadata_v1' THEN
              parsed.provider_refunded = 0
              AND parsed.provider_disputed = 0
              AND parsed.invoice_id IS NOT NULL
              AND jsonb_typeof(
                parsed.safe_metadata->'invoice_allocations'
              ) = 'array'
              AND NOT EXISTS (
                SELECT 1 FROM public.payment_allocations AS allocation
                WHERE allocation.payment_id = parsed.id
              )
              AND NOT EXISTS (
                SELECT 1
                FROM jsonb_array_elements(public.finance_jsonb_array(
                  parsed.safe_metadata->'manual_refund_allocations'
                )) AS manual_entry(value)
                WHERE NOT EXISTS (
                  SELECT 1
                  FROM jsonb_array_elements(public.finance_jsonb_array(
                    parsed.safe_metadata->'invoice_allocations'
                  )) AS gross_entry(value)
                  WHERE gross_entry.value->>'invoice_id' =
                      manual_entry.value->>'invoice_id'
                    AND jsonb_typeof(gross_entry.value->'amount') IN (
                      'number', 'string'
                    )
                    AND COALESCE(gross_entry.value->>'amount', '') ~
                      '^(?:0|[1-9][0-9]*)(?:\.[0-9]{1,2})?$'
                    AND CASE
                      WHEN jsonb_typeof(gross_entry.value->'amount') IN (
                          'number', 'string'
                        )
                        AND COALESCE(gross_entry.value->>'amount', '') ~
                          '^(?:0|[1-9][0-9]*)(?:\.[0-9]{1,2})?$'
                        AND jsonb_typeof(manual_entry.value->'amount') =
                          'string'
                        AND manual_entry.value->>'amount' ~
                          '^(?:0|[1-9][0-9]*)\.[0-9]{2}$'
                      THEN (gross_entry.value->>'amount')::numeric >=
                        (manual_entry.value->>'amount')::numeric
                      ELSE false
                    END
                )
              )
            WHEN 'table_v1' THEN
              NOT (parsed.safe_metadata ? 'invoice_allocations')
              AND (
                SELECT COALESCE(sum(allocation.amount), 0)
                FROM public.payment_allocations AS allocation
                WHERE allocation.payment_id = parsed.id
              ) = parsed.amount - parsed.manual_refunded -
                parsed.provider_refunded - parsed.provider_disputed
            ELSE false
          END
        )
      )
    );
$$;

-- A single exact net amount lets every representation count captured cash once
-- while retaining gross provider truth on payments.amount.
CREATE OR REPLACE FUNCTION public.finance_payment_net_amount(
    p_payment_id uuid,
    p_tenant_id uuid
)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT payment.amount - LEAST(
      payment.amount,
      CASE
        WHEN payment.metadata->>'manual_refund_version' = 'v1'
          AND jsonb_typeof(
            payment.metadata->'manual_refunded_amount'
          ) = 'string'
          AND payment.metadata->>'manual_refunded_amount' ~
            '^(?:0|[1-9][0-9]*)\.[0-9]{2}$'
          THEN (payment.metadata->>'manual_refunded_amount')::numeric
        ELSE 0
      END + CASE
        WHEN payment.payment_method = 'stripe'
          AND payment.metadata->>'stripe_financial_version' = 'v1'
          AND jsonb_typeof(payment.metadata->'refunded_amount') = 'string'
          AND payment.metadata->>'refunded_amount' ~
            '^(?:0|[1-9][0-9]*)\.[0-9]{2}$'
          AND jsonb_typeof(
            payment.metadata->'stripe_disputed_amount'
          ) = 'string'
          AND payment.metadata->>'stripe_disputed_amount' ~
            '^(?:0|[1-9][0-9]*)\.[0-9]{2}$'
          THEN (payment.metadata->>'refunded_amount')::numeric +
            (payment.metadata->>'stripe_disputed_amount')::numeric
        ELSE 0
      END
    )
    FROM public.payments AS payment
    WHERE payment.id = p_payment_id
      AND payment.tenant_id = p_tenant_id
      AND public.finance_manual_refund_is_coherent(
        payment.id,
        p_tenant_id
      );
$$;

-- Overpayment reconciliation creates two assets (an invoice credit and an
-- optional student credit note). Every later refund/correction records the
-- exact source-identified debit split. Parse it procedurally so malformed JSON
-- can only return false; no cast or object-key call relies on SQL Boolean order.
-- This non-recursive half of the credit-note equation lets the source payment
-- prove the note's post-debit state without calling finance_credit_note_is_coherent,
-- which in turn consumes the overpayment debit helper.
CREATE OR REPLACE FUNCTION public.finance_overpayment_credit_asset_is_coherent(
    p_payment_id uuid,
    p_tenant_id uuid,
    p_credit_note_id uuid,
    p_credit_amount numeric,
    p_credit_debit numeric
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT p_credit_amount > 0
      AND p_credit_debit >= 0
      AND p_credit_debit <= p_credit_amount
      AND EXISTS (
        SELECT 1
        FROM public.payments AS source_payment
        JOIN public.credit_notes AS credit_note
          ON credit_note.id = p_credit_note_id
        WHERE source_payment.id = p_payment_id
          AND source_payment.tenant_id = p_tenant_id
          AND source_payment.deleted_at IS NULL
          AND credit_note.tenant_id = p_tenant_id
          AND credit_note.student_id = source_payment.student_id
          AND credit_note.refund_id IS NULL
          AND credit_note.amount = p_credit_amount
          AND upper(COALESCE(credit_note.currency, '')) =
            upper(COALESCE(source_payment.currency, ''))
          AND credit_note.deleted_at IS NULL
          AND credit_note.remaining_balance = credit_note.amount
            - COALESCE((
                SELECT sum(application.amount_applied)
                FROM public.credit_note_applications AS application
                WHERE application.credit_note_id = credit_note.id
              ), 0)
            - p_credit_debit
          AND credit_note.remaining_balance >= 0
          AND credit_note.remaining_balance <= credit_note.amount
          AND credit_note.status = CASE
            WHEN credit_note.remaining_balance = 0 THEN 'used'
            ELSE 'active'
          END
          AND NOT EXISTS (
            SELECT 1
            FROM public.credit_note_applications AS application
            LEFT JOIN public.invoices AS invoice
              ON invoice.id = application.invoice_id
            WHERE application.credit_note_id = credit_note.id
              AND (
                application.tenant_id IS DISTINCT FROM p_tenant_id
                OR application.amount_applied <= 0
                OR application.amount_applied > credit_note.amount
                OR invoice.id IS NULL
                OR invoice.tenant_id IS DISTINCT FROM p_tenant_id
                OR invoice.student_id IS DISTINCT FROM credit_note.student_id
                OR upper(COALESCE(invoice.currency, '')) <>
                  upper(COALESCE(credit_note.currency, ''))
                OR NOT public.finance_invoice_core_is_coherent(
                  invoice.id,
                  p_tenant_id
                )
              )
          )
          AND NOT EXISTS (
            SELECT 1
            FROM public.payments AS sibling
            WHERE sibling.id <> source_payment.id
              AND sibling.tenant_id = p_tenant_id
              AND sibling.deleted_at IS NULL
              AND (
                public.finance_jsonb_object(
                  sibling.metadata->'overpayment_allocation'
                )->>'credit_note_id' = credit_note.id::text
                OR EXISTS (
                  SELECT 1
                  FROM jsonb_array_elements(public.finance_jsonb_array(
                    sibling.metadata->'overpayment_debits'
                  )) AS debit(value)
                  WHERE debit.value->>'credit_note_id' = credit_note.id::text
                )
              )
          )
      );
$$;

CREATE OR REPLACE FUNCTION public.finance_overpayment_debits_are_coherent(
    p_payment_id uuid,
    p_tenant_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_payment public.payments%ROWTYPE;
    v_metadata jsonb;
    v_allocation jsonb;
    v_debits jsonb;
    v_entry record;
    v_value jsonb;
    v_keys text[];
    v_has_allocation boolean;
    v_has_version boolean;
    v_has_debits boolean;
    v_allocation_valid boolean := false;
    v_invoice_id text;
    v_credit_note_id text;
    v_invoice_cap numeric;
    v_credit_cap numeric;
    v_invoice_sum numeric := 0;
    v_credit_sum numeric := 0;
    v_refund_invoice_sum numeric := 0;
    v_refund_credit_sum numeric := 0;
    v_entry_invoice numeric;
    v_entry_credit numeric;
    v_kind text;
    v_source_id text;
    v_entry_invoice_id text;
    v_entry_credit_note_id text;
    v_seen text[] := ARRAY[]::text[];
    v_count integer := 0;
    v_corrections integer := 0;
    v_refunds integer := 0;
    v_manual_state jsonb;
    v_manual_total numeric;
BEGIN
    SELECT payment.* INTO v_payment
    FROM public.payments AS payment
    WHERE payment.id = p_payment_id
      AND payment.tenant_id = p_tenant_id
      AND payment.deleted_at IS NULL;
    IF NOT FOUND THEN RETURN false; END IF;

    v_metadata := CASE WHEN jsonb_typeof(v_payment.metadata) = 'object'
      THEN v_payment.metadata ELSE '{}'::jsonb END;
    IF v_metadata ?| ARRAY[
      'manual_refund_version', 'manual_refund_representation',
      'manual_refund_allocations'
    ] THEN RETURN false; END IF;
    v_has_allocation := v_metadata ? 'overpayment_allocation';
    v_has_version := v_metadata ? 'overpayment_debit_version';
    v_has_debits := v_metadata ? 'overpayment_debits';
    IF v_has_version <> v_has_debits THEN RETURN false; END IF;

    IF v_has_allocation THEN
      v_allocation := public.finance_jsonb_object(
        v_metadata->'overpayment_allocation'
      );
      SELECT array_agg(key ORDER BY key) INTO v_keys
      FROM jsonb_object_keys(v_allocation) AS key;
      IF v_keys IS DISTINCT FROM ARRAY[
        'credit_note_amount', 'credit_note_id', 'invoice_amount', 'invoice_id'
      ]::text[] OR jsonb_typeof(v_allocation->'invoice_id') <> 'string'
        OR NOT (
          v_allocation->'credit_note_id' = 'null'::jsonb
          OR jsonb_typeof(v_allocation->'credit_note_id') = 'string'
        )
      THEN RETURN false; END IF;

      v_invoice_id := v_allocation->>'invoice_id';
      v_credit_note_id := v_allocation->>'credit_note_id';
      v_invoice_cap := public.finance_jsonb_exact_money(
        v_allocation->'invoice_amount'
      );
      v_credit_cap := public.finance_jsonb_exact_money(
        v_allocation->'credit_note_amount'
      );
      IF v_invoice_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        OR (v_credit_note_id IS NOT NULL AND v_credit_note_id !~*
          '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
        OR v_invoice_cap IS NULL OR v_invoice_cap <= 0
        OR v_credit_cap IS NULL OR v_credit_cap <= 0
        OR v_invoice_cap + v_credit_cap <> v_payment.amount
        OR v_payment.invoice_id::text IS DISTINCT FROM v_invoice_id
        OR jsonb_typeof(v_metadata->'invoice_allocations') <> 'array'
        OR jsonb_array_length(public.finance_jsonb_array(
          v_metadata->'invoice_allocations'
        )) <> 1
      THEN RETURN false; END IF;

      v_value := public.finance_jsonb_object(
        public.finance_jsonb_array(v_metadata->'invoice_allocations')->0
      );
      SELECT array_agg(key ORDER BY key) INTO v_keys
      FROM jsonb_object_keys(v_value) AS key;
      IF v_keys IS DISTINCT FROM ARRAY['amount', 'invoice_id']::text[]
        OR v_value->>'invoice_id' IS DISTINCT FROM v_invoice_id
        OR public.finance_jsonb_exact_money(v_value->'amount') IS DISTINCT FROM
          v_invoice_cap
        OR NOT EXISTS (
          SELECT 1 FROM public.invoices AS invoice
          WHERE invoice.id::text = v_invoice_id
            AND invoice.tenant_id = p_tenant_id
            AND invoice.student_id = v_payment.student_id
            AND upper(COALESCE(invoice.currency, '')) =
              upper(COALESCE(v_payment.currency, ''))
            AND public.finance_invoice_core_is_coherent(
              invoice.id, p_tenant_id
            )
        )
        OR (
          v_credit_note_id IS NOT NULL AND NOT EXISTS (
            SELECT 1 FROM public.credit_notes AS credit_note
            WHERE credit_note.id::text = v_credit_note_id
              AND credit_note.tenant_id = p_tenant_id
              AND credit_note.student_id = v_payment.student_id
              AND credit_note.refund_id IS NULL
              AND credit_note.amount = v_credit_cap
              AND upper(COALESCE(credit_note.currency, '')) =
                upper(COALESCE(v_payment.currency, ''))
              AND credit_note.deleted_at IS NULL
          )
        )
      THEN RETURN false; END IF;
      v_allocation_valid := true;
    END IF;

    IF NOT v_has_version THEN
      RETURN v_allocation_valid
        AND v_payment.status IN ('completed', 'paid')
        AND NOT (v_metadata ? 'manual_overpayment_refund')
        AND NOT (v_metadata ? 'manual_refunded_amount')
        AND (
          v_credit_note_id IS NULL
          OR public.finance_overpayment_credit_asset_is_coherent(
            p_payment_id,
            p_tenant_id,
            v_credit_note_id::uuid,
            v_credit_cap,
            0
          )
        );
    END IF;

    IF jsonb_typeof(v_metadata->'overpayment_debit_version') <> 'string'
      OR v_metadata->>'overpayment_debit_version' <> 'v1'
      OR jsonb_typeof(v_metadata->'overpayment_debits') <> 'array'
      OR jsonb_array_length(public.finance_jsonb_array(
        v_metadata->'overpayment_debits'
      )) = 0
    THEN RETURN false; END IF;
    v_debits := public.finance_jsonb_array(v_metadata->'overpayment_debits');

    FOR v_entry IN SELECT value FROM jsonb_array_elements(v_debits) AS value
    LOOP
      v_count := v_count + 1;
      v_value := public.finance_jsonb_object(v_entry.value);
      SELECT array_agg(key ORDER BY key) INTO v_keys
      FROM jsonb_object_keys(v_value) AS key;
      IF v_keys IS DISTINCT FROM ARRAY[
        'credit_note_amount', 'credit_note_id', 'invoice_amount', 'invoice_id',
        'kind', 'source_id'
      ]::text[]
        OR jsonb_typeof(v_value->'kind') <> 'string'
        OR jsonb_typeof(v_value->'source_id') <> 'string'
        OR jsonb_typeof(v_value->'invoice_id') <> 'string'
        OR NOT (
          v_value->'credit_note_id' = 'null'::jsonb
          OR jsonb_typeof(v_value->'credit_note_id') = 'string'
        )
      THEN RETURN false; END IF;

      v_kind := v_value->>'kind';
      v_source_id := v_value->>'source_id';
      v_entry_invoice_id := v_value->>'invoice_id';
      v_entry_credit_note_id := v_value->>'credit_note_id';
      v_entry_invoice := public.finance_jsonb_exact_money(
        v_value->'invoice_amount'
      );
      v_entry_credit := public.finance_jsonb_exact_money(
        v_value->'credit_note_amount'
      );
      IF v_kind NOT IN ('refund', 'correction')
        OR v_source_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        OR v_entry_invoice_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        OR (v_entry_credit_note_id IS NOT NULL AND v_entry_credit_note_id !~*
          '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
        OR v_entry_invoice IS NULL OR v_entry_invoice < 0
        OR v_entry_credit IS NULL OR v_entry_credit < 0
        OR v_entry_invoice + v_entry_credit <= 0
        OR (v_kind || ':' || v_source_id) = ANY(v_seen)
        OR NOT EXISTS (
          SELECT 1 FROM public.invoices AS invoice
          WHERE invoice.id::text = v_entry_invoice_id
            AND invoice.tenant_id = p_tenant_id
            AND invoice.student_id = v_payment.student_id
            AND upper(COALESCE(invoice.currency, '')) =
              upper(COALESCE(v_payment.currency, ''))
            AND public.finance_invoice_core_is_coherent(
              invoice.id, p_tenant_id
            )
        )
      THEN RETURN false; END IF;
      v_seen := array_append(v_seen, v_kind || ':' || v_source_id);
      v_invoice_sum := v_invoice_sum + v_entry_invoice;
      v_credit_sum := v_credit_sum + v_entry_credit;

      IF v_kind = 'refund' THEN
        v_refunds := v_refunds + 1;
        IF NOT v_allocation_valid
          OR v_entry_invoice_id IS DISTINCT FROM v_invoice_id
          OR v_entry_credit_note_id IS DISTINCT FROM v_credit_note_id
          OR NOT EXISTS (
            SELECT 1 FROM public.refunds AS refund
            WHERE refund.id::text = v_source_id
              AND refund.tenant_id = p_tenant_id
              AND refund.payment_id = v_payment.id
              AND refund.student_id = v_payment.student_id
              AND refund.amount = v_entry_invoice + v_entry_credit
              AND upper(COALESCE(refund.currency, '')) =
                upper(COALESCE(v_payment.currency, ''))
              AND refund.status = 'processed'
              AND refund.deleted_at IS NULL
          )
        THEN RETURN false; END IF;
        v_refund_invoice_sum := v_refund_invoice_sum + v_entry_invoice;
        v_refund_credit_sum := v_refund_credit_sum + v_entry_credit;
      ELSE
        v_corrections := v_corrections + 1;
        IF v_source_id IS DISTINCT FROM v_payment.id::text
          OR v_has_allocation
        THEN RETURN false; END IF;
      END IF;
    END LOOP;

    IF v_corrections = 1 THEN
      IF v_count <> 1 OR v_refunds <> 0 OR v_payment.status <> 'failed'
        OR v_invoice_sum + v_credit_sum <> v_payment.amount
        OR jsonb_typeof(v_metadata->'invoice_allocations') <> 'array'
        OR jsonb_array_length(public.finance_jsonb_array(
          v_metadata->'invoice_allocations'
        )) <> 0
        OR v_metadata ? 'manual_overpayment_refund'
        OR v_metadata ? 'manual_refunded_amount'
        OR (
          v_entry_credit_note_id IS NOT NULL AND NOT EXISTS (
            SELECT 1 FROM public.credit_notes AS credit_note
            WHERE credit_note.id::text = v_entry_credit_note_id
              AND credit_note.tenant_id = p_tenant_id
              AND credit_note.student_id = v_payment.student_id
              AND credit_note.refund_id IS NULL
              AND credit_note.amount = v_entry_credit
              AND credit_note.remaining_balance = 0
              AND credit_note.status = 'used'
              AND credit_note.deleted_at IS NULL
          )
      )
      THEN RETURN false; END IF;
      IF v_entry_credit_note_id IS NOT NULL
         AND NOT public.finance_overpayment_credit_asset_is_coherent(
           p_payment_id,
           p_tenant_id,
           v_entry_credit_note_id::uuid,
           v_entry_credit,
           v_credit_sum
         )
      THEN RETURN false; END IF;
      RETURN true;
    END IF;

    IF v_corrections <> 0 OR v_refunds <> v_count OR NOT v_allocation_valid
      OR v_invoice_sum > v_invoice_cap OR v_credit_sum > v_credit_cap
      OR v_payment.status <> (CASE
        WHEN v_invoice_sum + v_credit_sum >= v_payment.amount
          THEN 'refunded' ELSE 'completed' END)
    THEN RETURN false; END IF;

    v_manual_state := public.finance_jsonb_object(
      v_metadata->'manual_overpayment_refund'
    );
    SELECT array_agg(key ORDER BY key) INTO v_keys
    FROM jsonb_object_keys(v_manual_state) AS key;
    v_manual_total := public.finance_jsonb_exact_money(
      v_metadata->'manual_refunded_amount'
    );
    IF v_keys IS DISTINCT FROM ARRAY[
        'credit_note_amount', 'invoice_amount'
      ]::text[]
      OR public.finance_jsonb_exact_money(
        v_manual_state->'invoice_amount'
      ) IS DISTINCT FROM v_refund_invoice_sum
      OR public.finance_jsonb_exact_money(
        v_manual_state->'credit_note_amount'
      ) IS DISTINCT FROM v_refund_credit_sum
      OR v_manual_total IS DISTINCT FROM
        v_refund_invoice_sum + v_refund_credit_sum
    THEN RETURN false; END IF;
    IF v_credit_note_id IS NOT NULL
       AND NOT public.finance_overpayment_credit_asset_is_coherent(
         p_payment_id,
         p_tenant_id,
         v_credit_note_id::uuid,
         v_credit_cap,
         v_credit_sum
       )
    THEN RETURN false; END IF;
    RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.finance_overpayment_invoice_debit_amount(
    p_payment_id uuid,
    p_invoice_id uuid,
    p_tenant_id uuid
)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT CASE
      WHEN NOT public.finance_overpayment_debits_are_coherent(
        p_payment_id, p_tenant_id
      ) THEN NULL
      ELSE COALESCE((
        SELECT sum(public.finance_jsonb_exact_money(entry.value->'invoice_amount'))
        FROM public.payments AS payment
        CROSS JOIN LATERAL jsonb_array_elements(public.finance_jsonb_array(
          payment.metadata->'overpayment_debits'
        )) AS entry(value)
        WHERE payment.id = p_payment_id
          AND payment.tenant_id = p_tenant_id
          AND entry.value->>'invoice_id' = p_invoice_id::text
      ), 0)
    END;
$$;

CREATE OR REPLACE FUNCTION public.finance_overpayment_credit_debit_amount(
    p_payment_id uuid,
    p_credit_note_id uuid,
    p_tenant_id uuid
)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT CASE
      WHEN NOT public.finance_overpayment_debits_are_coherent(
        p_payment_id, p_tenant_id
      ) THEN NULL
      ELSE COALESCE((
        SELECT sum(public.finance_jsonb_exact_money(
          entry.value->'credit_note_amount'
        ))
        FROM public.payments AS payment
        CROSS JOIN LATERAL jsonb_array_elements(public.finance_jsonb_array(
          payment.metadata->'overpayment_debits'
        )) AS entry(value)
        WHERE payment.id = p_payment_id
          AND payment.tenant_id = p_tenant_id
          AND entry.value->>'credit_note_id' = p_credit_note_id::text
      ), 0)
    END;
$$;

-- An application spends a credit-note asset. Every invoice using any part of
-- the note must see the entire locked asset equation, not merely the one
-- application row attached to that invoice.
CREATE OR REPLACE FUNCTION public.finance_credit_note_is_coherent(
    p_credit_note_id uuid,
    p_tenant_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
      SELECT 1
      FROM public.credit_notes AS credit_note
      JOIN public.students AS student
        ON student.id = credit_note.student_id
      WHERE credit_note.id = p_credit_note_id
        AND credit_note.tenant_id = p_tenant_id
        AND credit_note.deleted_at IS NULL
        AND student.tenant_id = p_tenant_id
        AND credit_note.amount > 0
        AND credit_note.remaining_balance >= 0
        AND credit_note.remaining_balance <= credit_note.amount
        AND credit_note.remaining_balance = credit_note.amount
          - COALESCE((
              SELECT sum(application.amount_applied)
              FROM public.credit_note_applications AS application
              WHERE application.credit_note_id = credit_note.id
            ), 0)
          - COALESCE((
              SELECT sum(public.finance_overpayment_credit_debit_amount(
                source_payment.id,
                credit_note.id,
                p_tenant_id
              ))
              FROM public.payments AS source_payment
              WHERE source_payment.tenant_id = p_tenant_id
                AND source_payment.deleted_at IS NULL
                AND (
                  public.finance_jsonb_object(
                    source_payment.metadata->'overpayment_allocation'
                  )->>'credit_note_id' = credit_note.id::text
                  OR EXISTS (
                    SELECT 1
                    FROM jsonb_array_elements(public.finance_jsonb_array(
                      source_payment.metadata->'overpayment_debits'
                    )) AS debit(value)
                    WHERE debit.value->>'credit_note_id' = credit_note.id::text
                  )
                )
            ), 0)
        AND credit_note.status = CASE
          WHEN credit_note.remaining_balance = 0 THEN 'used'
          ELSE 'active'
        END
        AND (
          credit_note.refund_id IS NULL
          OR EXISTS (
            SELECT 1
            FROM public.refunds AS refund
            JOIN public.payments AS source_payment
              ON source_payment.id = refund.payment_id
            JOIN public.students AS source_student
              ON source_student.id = source_payment.student_id
            WHERE refund.id = credit_note.refund_id
              AND refund.tenant_id = p_tenant_id
              AND refund.student_id = credit_note.student_id
              AND refund.amount = credit_note.amount
              AND upper(COALESCE(refund.currency, '')) =
                upper(COALESCE(credit_note.currency, ''))
              AND refund.refund_method = 'credit_note'
              AND refund.status = 'processed'
              AND refund.deleted_at IS NULL
              AND source_payment.tenant_id = p_tenant_id
              AND source_payment.student_id = credit_note.student_id
              AND source_payment.deleted_at IS NULL
              AND source_payment.status IN (
                'completed', 'paid', 'refunded', 'disputed'
              )
              AND source_payment.amount >= refund.amount
              AND upper(COALESCE(source_payment.currency, '')) =
                upper(COALESCE(credit_note.currency, ''))
              AND source_student.tenant_id = p_tenant_id
              AND (
                source_payment.organization_id IS NULL
                OR source_payment.organization_id =
                  source_student.organization_id
              )
              AND (
                source_payment.guardian_id IS NULL
                OR (
                  EXISTS (
                    SELECT 1 FROM public.guardians AS guardian
                    WHERE guardian.id = source_payment.guardian_id
                      AND guardian.tenant_id = p_tenant_id
                  )
                  AND EXISTS (
                    SELECT 1
                    FROM public.student_guardians AS link
                    WHERE link.student_id = source_payment.student_id
                      AND link.guardian_id = source_payment.guardian_id
                      AND link.tenant_id = p_tenant_id
                  )
                )
              )
              AND public.finance_manual_refund_is_coherent(
                source_payment.id,
                p_tenant_id
              )
              AND (
                source_payment.invoice_id IS NULL
                OR EXISTS (
                  SELECT 1 FROM public.invoices AS source_invoice
                  WHERE source_invoice.id = source_payment.invoice_id
                    AND source_invoice.tenant_id = p_tenant_id
                    AND source_invoice.student_id = source_payment.student_id
                    AND upper(COALESCE(source_invoice.currency, '')) =
                      upper(COALESCE(source_payment.currency, ''))
                    AND public.finance_invoice_core_is_coherent(
                      source_invoice.id,
                      p_tenant_id
                    )
                )
              )
              AND NOT EXISTS (
                SELECT 1
                FROM public.payment_allocations AS allocation
                LEFT JOIN public.invoices AS source_invoice
                  ON source_invoice.id = allocation.invoice_id
                WHERE allocation.payment_id = source_payment.id
                  AND (
                    allocation.tenant_id IS DISTINCT FROM p_tenant_id
                    OR allocation.amount <= 0
                    OR source_invoice.id IS NULL
                    OR source_invoice.tenant_id IS DISTINCT FROM p_tenant_id
                    OR source_invoice.student_id IS DISTINCT FROM
                      source_payment.student_id
                    OR upper(COALESCE(source_invoice.currency, '')) <>
                      upper(COALESCE(source_payment.currency, ''))
                    OR NOT public.finance_invoice_core_is_coherent(
                      source_invoice.id,
                      p_tenant_id
                    )
                  )
              )
          )
        )
        AND NOT EXISTS (
          SELECT 1
          FROM public.credit_notes AS sibling
          WHERE sibling.refund_id = credit_note.refund_id
            AND sibling.id <> credit_note.id
            AND sibling.deleted_at IS NULL
        )
        AND NOT EXISTS (
          SELECT 1
          FROM public.payments AS source_payment
          WHERE source_payment.tenant_id = p_tenant_id
            AND source_payment.deleted_at IS NULL
            AND (
            public.finance_jsonb_object(
              source_payment.metadata->'overpayment_allocation'
            )->>'credit_note_id' = credit_note.id::text
            OR EXISTS (
              SELECT 1
              FROM jsonb_array_elements(public.finance_jsonb_array(
                source_payment.metadata->'overpayment_debits'
              )) AS debit(value)
              WHERE debit.value->>'credit_note_id' = credit_note.id::text
            )
          )
            AND (
              source_payment.student_id IS DISTINCT FROM
                credit_note.student_id
              OR upper(COALESCE(source_payment.currency, '')) <>
                upper(COALESCE(credit_note.currency, ''))
              OR NOT public.finance_overpayment_debits_are_coherent(
                source_payment.id,
                p_tenant_id
              )
            )
        )
        AND 1 >= (
          SELECT count(*)
          FROM public.payments AS source_payment
          WHERE source_payment.tenant_id = p_tenant_id
            AND source_payment.deleted_at IS NULL
            AND (
            public.finance_jsonb_object(
              source_payment.metadata->'overpayment_allocation'
            )->>'credit_note_id' = credit_note.id::text
            OR EXISTS (
              SELECT 1
              FROM jsonb_array_elements(public.finance_jsonb_array(
                source_payment.metadata->'overpayment_debits'
              )) AS debit(value)
              WHERE debit.value->>'credit_note_id' = credit_note.id::text
            )
          )
        )
        AND (
          credit_note.refund_id IS NULL
          OR NOT EXISTS (
            SELECT 1
            FROM public.payments AS source_payment
            WHERE source_payment.tenant_id = p_tenant_id
              AND source_payment.deleted_at IS NULL
              AND (
                public.finance_jsonb_object(
                  source_payment.metadata->'overpayment_allocation'
                )->>'credit_note_id' = credit_note.id::text
                OR EXISTS (
                  SELECT 1
                  FROM jsonb_array_elements(public.finance_jsonb_array(
                    source_payment.metadata->'overpayment_debits'
                  )) AS debit(value)
                  WHERE debit.value->>'credit_note_id' = credit_note.id::text
                )
              )
          )
        )
        AND NOT EXISTS (
          SELECT 1
          FROM public.credit_note_applications AS application
          LEFT JOIN public.invoices AS invoice
            ON invoice.id = application.invoice_id
          WHERE application.credit_note_id = credit_note.id
            AND (
              application.tenant_id IS DISTINCT FROM p_tenant_id
              OR application.amount_applied <= 0
              OR application.amount_applied > credit_note.amount
              OR invoice.id IS NULL
              OR invoice.tenant_id IS DISTINCT FROM p_tenant_id
              OR invoice.student_id IS DISTINCT FROM credit_note.student_id
              OR upper(COALESCE(invoice.currency, '')) <>
                upper(COALESCE(credit_note.currency, ''))
              OR NOT public.finance_invoice_core_is_coherent(
                invoice.id,
                p_tenant_id
              )
            )
        )
    );
$$;

-- The persisted invoice scalar must equal its durable credit constituents.
-- This is deliberately independent of the relation predicates so both a
-- receipt payment and an invoice cohort can detect completed-but-uncredited
-- direct cash without introducing recursive SQL functions.
CREATE OR REPLACE FUNCTION public.finance_invoice_constituents_match(
    p_invoice_id uuid,
    p_tenant_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
      SELECT 1
      FROM public.invoices AS invoice
      WHERE invoice.id = p_invoice_id
        AND invoice.tenant_id = p_tenant_id
        AND NOT EXISTS (
          SELECT 1
          FROM public.payment_allocations AS allocation
          LEFT JOIN public.payments AS payment
            ON payment.id = allocation.payment_id
          WHERE allocation.invoice_id = invoice.id
            AND (
              allocation.tenant_id IS DISTINCT FROM p_tenant_id
              OR allocation.amount <= 0
              OR payment.id IS NULL
              OR payment.tenant_id IS DISTINCT FROM p_tenant_id
              OR payment.deleted_at IS NOT NULL
              OR (
                payment.status NOT IN ('completed', 'paid')
                AND NOT (
                  payment.status IN ('refunded', 'disputed')
                  AND payment.metadata->>'manual_refund_representation' =
                    'metadata_v1'
                  AND public.finance_payment_net_amount(
                    payment.id,
                    p_tenant_id
                  ) = 0
                )
                AND NOT (
                  payment.status = 'refunded'
                  AND payment.metadata->>'overpayment_debit_version' = 'v1'
                  AND public.finance_overpayment_debits_are_coherent(
                    payment.id,
                    p_tenant_id
                  )
                )
                AND NOT (
                  payment.status = 'failed'
                  AND payment.metadata->>'overpayment_debit_version' = 'v1'
                  AND public.finance_overpayment_debits_are_coherent(
                    payment.id,
                    p_tenant_id
                  )
                  AND jsonb_array_length(public.finance_jsonb_array(
                    payment.metadata->'invoice_allocations'
                  )) = 0
                )
              )
              OR payment.student_id IS DISTINCT FROM invoice.student_id
              OR upper(COALESCE(payment.currency, '')) <>
                upper(COALESCE(invoice.currency, ''))
              OR (
                payment.invoice_id IS NOT NULL
                AND payment.invoice_id IS DISTINCT FROM invoice.id
              )
            )
        )
        AND NOT EXISTS (
          SELECT 1
          FROM public.payments AS payment
          WHERE payment.tenant_id = p_tenant_id
            AND payment.deleted_at IS NULL
            AND (
              payment.invoice_id = invoice.id
              OR EXISTS (
                SELECT 1
                FROM public.payment_allocations AS allocation
                WHERE allocation.payment_id = payment.id
                  AND allocation.invoice_id = invoice.id
              )
              OR EXISTS (
                SELECT 1
                FROM jsonb_array_elements(
                  CASE WHEN jsonb_typeof(
                    payment.metadata->'invoice_allocations'
                  ) = 'array'
                    THEN payment.metadata->'invoice_allocations'
                    ELSE '[]'::jsonb END
                ) AS entry(value)
                WHERE entry.value->>'invoice_id' = invoice.id::text
              )
            )
            AND NOT public.finance_manual_refund_is_coherent(
              payment.id,
              p_tenant_id
            )
        )
        AND NOT EXISTS (
          SELECT 1
          FROM public.payments AS payment
          WHERE payment.tenant_id = p_tenant_id
            AND payment.deleted_at IS NULL
            AND (
              payment.invoice_id = invoice.id
              OR EXISTS (
                SELECT 1
                FROM jsonb_array_elements(public.finance_jsonb_array(
                  payment.metadata->'invoice_allocations'
                )) AS entry(value)
                WHERE entry.value->>'invoice_id' = invoice.id::text
              )
              OR public.finance_jsonb_object(
                payment.metadata->'overpayment_allocation'
              )->>'invoice_id' = invoice.id::text
              OR EXISTS (
                SELECT 1
                FROM jsonb_array_elements(public.finance_jsonb_array(
                  payment.metadata->'overpayment_debits'
                )) AS debit(value)
                WHERE debit.value->>'invoice_id' = invoice.id::text
              )
            )
            AND COALESCE(payment.metadata, '{}'::jsonb) ?| ARRAY[
              'overpayment_allocation', 'overpayment_debit_version',
              'overpayment_debits'
            ]
            AND NOT public.finance_overpayment_debits_are_coherent(
              payment.id,
              p_tenant_id
            )
        )
        AND NOT EXISTS (
          SELECT 1
          FROM public.payments AS payment
          WHERE payment.tenant_id = p_tenant_id
            AND payment.deleted_at IS NULL
            AND payment.metadata ? 'invoice_allocations'
            AND (
              payment.invoice_id = invoice.id
              OR EXISTS (
                SELECT 1
                FROM jsonb_array_elements(
                  CASE WHEN jsonb_typeof(
                    payment.metadata->'invoice_allocations'
                  ) = 'array'
                    THEN payment.metadata->'invoice_allocations'
                    ELSE '[]'::jsonb END
                ) AS scoped_entry(value)
                WHERE scoped_entry.value->>'invoice_id' = invoice.id::text
              )
            )
            AND (
              jsonb_typeof(payment.metadata->'invoice_allocations') <> 'array'
              OR (
                payment.status NOT IN ('completed', 'paid')
                AND NOT (
                  payment.status IN ('refunded', 'disputed')
                  AND payment.metadata->>'manual_refund_representation' =
                    'metadata_v1'
                  AND public.finance_payment_net_amount(
                    payment.id,
                    p_tenant_id
                  ) = 0
                )
                AND NOT (
                  payment.status = 'refunded'
                  AND payment.metadata->>'overpayment_debit_version' = 'v1'
                  AND public.finance_overpayment_debits_are_coherent(
                    payment.id,
                    p_tenant_id
                  )
                )
                AND NOT (
                  payment.status = 'failed'
                  AND payment.metadata->>'overpayment_debit_version' = 'v1'
                  AND public.finance_overpayment_debits_are_coherent(
                    payment.id,
                    p_tenant_id
                  )
                  AND jsonb_array_length(public.finance_jsonb_array(
                    payment.metadata->'invoice_allocations'
                  )) = 0
                )
              )
              OR EXISTS (
                SELECT 1
                FROM jsonb_array_elements(
                  CASE WHEN jsonb_typeof(
                    payment.metadata->'invoice_allocations'
                  ) = 'array'
                    THEN payment.metadata->'invoice_allocations'
                    ELSE '[]'::jsonb END
                ) AS entry(value)
                WHERE jsonb_typeof(entry.value) <> 'object'
                  OR jsonb_typeof(entry.value->'invoice_id') <> 'string'
                  OR public.finance_jsonb_exact_money(
                    entry.value->'amount'
                  ) IS NULL
                  OR public.finance_jsonb_exact_money(
                    entry.value->'amount'
                  ) <= 0
              )
            )
        )
        AND NOT EXISTS (
          SELECT 1
          FROM public.credit_note_applications AS application
          LEFT JOIN public.credit_notes AS credit_note
            ON credit_note.id = application.credit_note_id
          WHERE application.invoice_id = invoice.id
            AND (
              application.tenant_id IS DISTINCT FROM p_tenant_id
              OR application.amount_applied <= 0
              OR credit_note.id IS NULL
              OR credit_note.tenant_id IS DISTINCT FROM p_tenant_id
              OR credit_note.student_id IS DISTINCT FROM invoice.student_id
              OR credit_note.deleted_at IS NOT NULL
              OR upper(COALESCE(credit_note.currency, '')) <>
                upper(COALESCE(invoice.currency, ''))
              OR NOT public.finance_credit_note_is_coherent(
                credit_note.id,
                p_tenant_id
              )
            )
        )
        AND invoice.amount_paid =
          COALESCE((
            SELECT sum(allocation.amount)
            FROM public.payment_allocations AS allocation
            JOIN public.payments AS payment
              ON payment.id = allocation.payment_id
            WHERE allocation.invoice_id = invoice.id
              AND allocation.tenant_id = p_tenant_id
              AND payment.tenant_id = p_tenant_id
              AND payment.deleted_at IS NULL
          ), 0)
          + COALESCE((
            SELECT sum(CASE
              WHEN payment.metadata->>'manual_refund_representation' IN (
                  'direct_v1', 'table_v1'
                )
                OR (
                  payment.payment_method = 'stripe'
                  AND payment.metadata->>'stripe_financial_version' = 'v1'
                )
              THEN public.finance_payment_net_amount(
                payment.id,
                p_tenant_id
              )
              ELSE payment.amount
            END)
            FROM public.payments AS payment
            WHERE payment.invoice_id = invoice.id
              AND payment.tenant_id = p_tenant_id
              AND payment.deleted_at IS NULL
              AND payment.status IN ('completed', 'paid')
              AND NOT (COALESCE(payment.metadata, '{}'::jsonb)
                ? 'invoice_allocations')
              AND NOT EXISTS (
                SELECT 1 FROM public.payment_allocations AS allocation
                WHERE allocation.payment_id = payment.id
              )
          ), 0)
          + COALESCE((
            SELECT sum(
              public.finance_jsonb_exact_money(entry.value->'amount') - CASE
                WHEN payment.metadata->>'manual_refund_representation' =
                    'metadata_v1'
                THEN COALESCE((
                  SELECT public.finance_jsonb_exact_money(
                    manual_entry.value->'amount'
                  )
                  FROM jsonb_array_elements(public.finance_jsonb_array(
                    payment.metadata->'manual_refund_allocations'
                  )) AS manual_entry(value)
                  WHERE manual_entry.value->>'invoice_id' =
                    entry.value->>'invoice_id'
                ), 0)
                ELSE 0
              END - COALESCE(
                public.finance_overpayment_invoice_debit_amount(
                  payment.id,
                  invoice.id,
                  p_tenant_id
                ),
                0
              )
            )
            FROM public.payments AS payment
            CROSS JOIN LATERAL jsonb_array_elements(
              CASE WHEN jsonb_typeof(
                payment.metadata->'invoice_allocations'
              ) = 'array'
                THEN payment.metadata->'invoice_allocations'
                ELSE '[]'::jsonb END
            ) AS entry(value)
            WHERE payment.tenant_id = p_tenant_id
              AND payment.deleted_at IS NULL
              AND payment.status IN ('completed', 'paid')
              AND NOT EXISTS (
                SELECT 1 FROM public.payment_allocations AS allocation
                WHERE allocation.payment_id = payment.id
              )
              AND jsonb_typeof(entry.value) = 'object'
              AND entry.value->>'invoice_id' = invoice.id::text
              AND jsonb_typeof(entry.value->'amount') = 'string'
              AND entry.value->>'amount' ~
                '^(?:0|[1-9][0-9]*)\.[0-9]{2}$'
          ), 0)
          + COALESCE((
            SELECT sum(application.amount_applied)
            FROM public.credit_note_applications AS application
            WHERE application.invoice_id = invoice.id
              AND application.tenant_id = p_tenant_id
          ), 0)
    );
$$;

CREATE OR REPLACE FUNCTION public.finance_payment_is_coherent(
    p_payment_id uuid,
    p_tenant_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.payments AS payment
        JOIN public.students AS student
          ON student.id = payment.student_id
        JOIN public.organizations AS organization
          ON organization.id = student.organization_id
        WHERE payment.id = p_payment_id
          AND payment.tenant_id = p_tenant_id
          AND student.tenant_id = p_tenant_id
          AND organization.tenant_id = p_tenant_id
          AND payment.amount > 0
          AND upper(COALESCE(payment.currency, '')) ~ '^[A-Z]{3}$'
          AND public.finance_manual_refund_is_coherent(
              payment.id,
              p_tenant_id
          )
          AND public.finance_payment_net_amount(
              payment.id,
              p_tenant_id
          ) IS NOT NULL
          AND (
              student.profile_id IS NULL
              OR EXISTS (
                  SELECT 1
                  FROM public.profiles AS profile
                  WHERE profile.id = student.profile_id
                    AND profile.tenant_id = p_tenant_id
              )
          )
          AND (
              payment.organization_id IS NULL
              OR payment.organization_id = student.organization_id
          )
          AND (
              payment.guardian_id IS NULL
              OR (
                  EXISTS (
                      SELECT 1
                      FROM public.guardians AS guardian
                      WHERE guardian.id = payment.guardian_id
                        AND guardian.tenant_id = p_tenant_id
                  )
                  AND EXISTS (
                      SELECT 1
                      FROM public.student_guardians AS student_guardian
                      WHERE student_guardian.student_id = payment.student_id
                        AND student_guardian.guardian_id = payment.guardian_id
                        AND student_guardian.tenant_id = p_tenant_id
                  )
              )
          )
          AND (
              NOT (COALESCE(payment.metadata, '{}'::jsonb)
                ? 'invoice_allocations')
              OR (
                  payment.status = 'failed'
                  AND payment.metadata->>'overpayment_debit_version' = 'v1'
                  AND public.finance_overpayment_debits_are_coherent(
                    payment.id,
                    p_tenant_id
                  )
                  AND jsonb_typeof(
                    payment.metadata->'invoice_allocations'
                  ) = 'array'
                  AND jsonb_array_length(public.finance_jsonb_array(
                    payment.metadata->'invoice_allocations'
                  )) = 0
              )
              OR (
                  (
                    payment.status IN ('completed', 'paid')
                    OR (
                      payment.status IN ('refunded', 'disputed')
                      AND payment.metadata->>'manual_refund_representation' =
                        'metadata_v1'
                      AND public.finance_payment_net_amount(
                        payment.id,
                        p_tenant_id
                      ) = 0
                    )
                    OR (
                      payment.status = 'refunded'
                      AND payment.metadata->>'overpayment_debit_version' = 'v1'
                      AND public.finance_overpayment_debits_are_coherent(
                        payment.id,
                        p_tenant_id
                      )
                    )
                  )
                  AND jsonb_typeof(
                    payment.metadata->'invoice_allocations'
                  ) = 'array'
                  AND jsonb_array_length(public.finance_jsonb_array(
                    payment.metadata->'invoice_allocations'
                  )) > 0
                  AND NOT EXISTS (
                    SELECT 1
                    FROM jsonb_array_elements(public.finance_jsonb_array(
                      payment.metadata->'invoice_allocations'
                    )) AS entry(value)
                    WHERE CASE
                      WHEN jsonb_typeof(entry.value) <> 'object' THEN true
                      ELSE
                        ARRAY(
                          SELECT key FROM jsonb_object_keys(entry.value) AS key
                          ORDER BY key
                        ) <> ARRAY['amount', 'invoice_id']::text[]
                        OR jsonb_typeof(entry.value->'invoice_id') <> 'string'
                        OR public.finance_jsonb_exact_money(
                          entry.value->'amount'
                        ) IS NULL
                        OR public.finance_jsonb_exact_money(
                          entry.value->'amount'
                        ) <= 0
                        OR NOT EXISTS (
                          SELECT 1 FROM public.invoices AS split_invoice
                          WHERE split_invoice.id::text =
                              entry.value->>'invoice_id'
                            AND split_invoice.tenant_id = p_tenant_id
                            AND split_invoice.student_id = payment.student_id
                            AND upper(COALESCE(split_invoice.currency, '')) =
                              upper(COALESCE(payment.currency, ''))
                            AND public.finance_invoice_core_is_coherent(
                              split_invoice.id,
                              p_tenant_id
                            )
                            AND public.finance_invoice_constituents_match(
                              split_invoice.id,
                              p_tenant_id
                            )
                        )
                      END
                  )
                  AND jsonb_array_length(public.finance_jsonb_array(
                    payment.metadata->'invoice_allocations'
                  )) = (
                    SELECT count(DISTINCT entry.value->>'invoice_id')
                    FROM jsonb_array_elements(public.finance_jsonb_array(
                      payment.metadata->'invoice_allocations'
                    )) AS entry(value)
                  )
                  AND (
                    SELECT sum(public.finance_jsonb_exact_money(
                      entry.value->'amount'
                    ))
                    FROM jsonb_array_elements(public.finance_jsonb_array(
                      payment.metadata->'invoice_allocations'
                    )) AS entry(value)
                  ) + CASE WHEN payment.metadata ? 'overpayment_allocation'
                    THEN CASE WHEN COALESCE(
                      payment.metadata->'overpayment_allocation'
                        ->>'credit_note_amount', ''
                    ) ~ '^(?:0|[1-9][0-9]*)\.[0-9]{2}$'
                      THEN public.finance_jsonb_exact_money(
                        payment.metadata->'overpayment_allocation'
                          ->'credit_note_amount'
                      )
                      ELSE NULL
                    END
                    ELSE 0
                  END = payment.amount
              )
          )
          AND (
              NOT (COALESCE(payment.metadata, '{}'::jsonb) ?| ARRAY[
                'overpayment_allocation', 'overpayment_debit_version',
                'overpayment_debits'
              ])
              OR public.finance_overpayment_debits_are_coherent(
                payment.id,
                p_tenant_id
              )
          )
          AND (
              payment.invoice_id IS NULL
              OR (
                  public.finance_invoice_core_is_coherent(
                      payment.invoice_id,
                      p_tenant_id
                  )
                  AND public.finance_invoice_constituents_match(
                      payment.invoice_id,
                      p_tenant_id
                  )
                  AND EXISTS (
                      SELECT 1
                      FROM public.invoices AS direct_invoice
                      WHERE direct_invoice.id = payment.invoice_id
                        AND direct_invoice.tenant_id = p_tenant_id
                        AND direct_invoice.student_id = payment.student_id
                        AND upper(direct_invoice.currency) =
                            upper(payment.currency)
                  )
              )
          )
          AND NOT EXISTS (
              SELECT 1
              FROM public.payment_allocations AS allocation
              LEFT JOIN public.invoices AS allocated_invoice
                ON allocated_invoice.id = allocation.invoice_id
              WHERE allocation.payment_id = payment.id
                AND (
                    allocation.tenant_id IS DISTINCT FROM p_tenant_id
                    OR allocation.amount <= 0
                    OR (
                        payment.invoice_id IS NOT NULL
                        AND allocation.invoice_id IS DISTINCT FROM
                            payment.invoice_id
                    )
                    OR allocated_invoice.id IS NULL
                    OR allocated_invoice.tenant_id IS DISTINCT FROM p_tenant_id
                    OR allocated_invoice.student_id IS DISTINCT FROM
                        payment.student_id
                    OR upper(COALESCE(allocated_invoice.currency, '')) <>
                        upper(COALESCE(payment.currency, ''))
                    OR NOT public.finance_invoice_core_is_coherent(
                        allocation.invoice_id,
                        p_tenant_id
                    )
                )
          )
          AND (
              payment.status IN ('completed', 'paid')
              OR NOT EXISTS (
                  SELECT 1
                  FROM public.payment_allocations AS allocation
                  WHERE allocation.payment_id = payment.id
              )
          )
          AND NOT (
              COALESCE(payment.metadata, '{}'::jsonb)
                ? 'invoice_allocations'
              AND EXISTS (
                  SELECT 1
                  FROM public.payment_allocations AS allocation
                  WHERE allocation.payment_id = payment.id
              )
          )
          -- A payment may have no allocation constituent (pending cash and
          -- coherent legacy/manual direct payments), but once constituents
          -- exist each is positive above and their exact sum is the payment.
          -- Status must never exempt a partial pre-allocation from this proof.
          AND CASE
              WHEN payment.payment_method = 'stripe'
                AND jsonb_typeof(payment.metadata) = 'object'
                AND payment.metadata->>'stripe_financial_version' = 'v1'
              THEN public.finance_stripe_effect_is_coherent(
                payment.id,
                p_tenant_id
              )
              WHEN payment.metadata->>'manual_refund_representation' =
                  'table_v1'
              THEN (
                SELECT COALESCE(sum(allocation.amount), 0)
                FROM public.payment_allocations AS allocation
                WHERE allocation.payment_id = payment.id
              ) = public.finance_payment_net_amount(
                payment.id,
                p_tenant_id
              )
              WHEN payment.metadata->>'manual_refund_representation' IN (
                'direct_v1', 'metadata_v1'
              )
              THEN NOT EXISTS (
                SELECT 1
                FROM public.payment_allocations AS allocation
                WHERE allocation.payment_id = payment.id
              )
              ELSE
                NOT EXISTS (
                    SELECT 1
                    FROM public.payment_allocations AS allocation
                    WHERE allocation.payment_id = payment.id
                )
                OR (
                    SELECT COALESCE(sum(allocation.amount), 0)
                    FROM public.payment_allocations AS allocation
                    WHERE allocation.payment_id = payment.id
                ) = payment.amount
          END
    );
$$;

CREATE OR REPLACE FUNCTION public.finance_invoice_is_coherent(
    p_invoice_id uuid,
    p_tenant_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT public.finance_invoice_core_is_coherent(
        p_invoice_id,
        p_tenant_id
    ) AND public.finance_invoice_constituents_match(
        p_invoice_id,
        p_tenant_id
    ) AND NOT EXISTS (
        SELECT 1
        FROM public.payments AS payment
        WHERE (
            payment.invoice_id = p_invoice_id
            OR EXISTS (
                SELECT 1
                FROM public.payment_allocations AS allocation
                WHERE allocation.payment_id = payment.id
                  AND allocation.invoice_id = p_invoice_id
            )
            OR EXISTS (
                SELECT 1
                FROM jsonb_array_elements(
                  CASE WHEN jsonb_typeof(
                    payment.metadata->'invoice_allocations'
                  ) = 'array' THEN payment.metadata->'invoice_allocations'
                    ELSE '[]'::jsonb END
                ) AS entry(value)
                WHERE entry.value->>'invoice_id' = p_invoice_id::text
            )
        )
          AND (
              payment.tenant_id IS DISTINCT FROM p_tenant_id
              OR NOT public.finance_payment_is_coherent(
                  payment.id,
                  p_tenant_id
              )
              OR payment.student_id IS DISTINCT FROM (
                  SELECT invoice.student_id
                  FROM public.invoices AS invoice
                  WHERE invoice.id = p_invoice_id
                    AND invoice.tenant_id = p_tenant_id
              )
          )
    );
$$;

-- Lock every identity row used by the payment predicate before a provider
-- claim. Missing rows are intentionally not collapsed into an empty clean
-- cohort; the predicate after these locks identifies them as poison.
CREATE OR REPLACE FUNCTION public.lock_finance_payment_relations(
    p_payment_id uuid,
    p_tenant_id uuid
)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_payment public.payments%ROWTYPE;
BEGIN
    SELECT payment.*
    INTO v_payment
    FROM public.payments AS payment
    WHERE payment.id = p_payment_id
      AND payment.tenant_id = p_tenant_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN;
    END IF;

    -- Lock mutable relation rows strongly. A key-only row lock would still
    -- allow a concurrent tenant/org/year/term/profile mutation of a non-key
    -- column to invalidate the predicate after it was checked.
    PERFORM 1 FROM public.payment_allocations
    WHERE payment_id = p_payment_id ORDER BY id FOR UPDATE;
    PERFORM 1 FROM public.students
    WHERE id = v_payment.student_id ORDER BY id FOR UPDATE;
    PERFORM 1 FROM public.profiles
    WHERE id = (
        SELECT student.profile_id
        FROM public.students AS student
        WHERE student.id = v_payment.student_id
    ) ORDER BY id FOR UPDATE;
    PERFORM 1 FROM public.organizations
    WHERE id = v_payment.organization_id
       OR id = (
           SELECT student.organization_id
           FROM public.students AS student
           WHERE student.id = v_payment.student_id
       )
       OR id IN (
           SELECT invoice.organization_id
           FROM public.invoices AS invoice
           WHERE invoice.id = v_payment.invoice_id
              OR invoice.id IN (
                  SELECT allocation.invoice_id
                  FROM public.payment_allocations AS allocation
                  WHERE allocation.payment_id = p_payment_id
              )
       )
    ORDER BY id FOR UPDATE;
    PERFORM 1 FROM public.guardians
    WHERE id = v_payment.guardian_id ORDER BY id FOR UPDATE;
    PERFORM 1 FROM public.student_guardians
    WHERE student_id = v_payment.student_id
      AND guardian_id = v_payment.guardian_id
    ORDER BY id FOR UPDATE;
    PERFORM 1 FROM public.invoices
    WHERE id = v_payment.invoice_id
       OR id IN (
           SELECT allocation.invoice_id
           FROM public.payment_allocations AS allocation
           WHERE allocation.payment_id = p_payment_id
       )
    ORDER BY id FOR UPDATE;
    PERFORM 1 FROM public.credit_note_applications
    WHERE invoice_id = v_payment.invoice_id
       OR invoice_id IN (
           SELECT allocation.invoice_id
           FROM public.payment_allocations AS allocation
           WHERE allocation.payment_id = p_payment_id
       )
    ORDER BY id FOR UPDATE;
    PERFORM 1 FROM public.credit_notes
    WHERE id IN (
        SELECT application.credit_note_id
        FROM public.credit_note_applications AS application
        WHERE application.invoice_id = v_payment.invoice_id
           OR application.invoice_id IN (
               SELECT allocation.invoice_id
               FROM public.payment_allocations AS allocation
               WHERE allocation.payment_id = p_payment_id
           )
    )
    ORDER BY id FOR UPDATE;
    -- A note's remaining asset is shared by every application, including
    -- applications to sibling invoices. Lock the whole note cohort and the
    -- originating processed refund/payment before evaluating its equation.
    PERFORM 1 FROM public.credit_note_applications
    WHERE credit_note_id IN (
        SELECT credit_note.id
        FROM public.credit_notes AS credit_note
        WHERE credit_note.id IN (
            SELECT application.credit_note_id
            FROM public.credit_note_applications AS application
            WHERE application.invoice_id = v_payment.invoice_id
               OR application.invoice_id IN (
                   SELECT allocation.invoice_id
                   FROM public.payment_allocations AS allocation
                   WHERE allocation.payment_id = p_payment_id
               )
        )
    )
    ORDER BY id FOR UPDATE;
    PERFORM 1 FROM public.refunds
    WHERE id IN (
        SELECT credit_note.refund_id
        FROM public.credit_notes AS credit_note
        WHERE credit_note.id IN (
            SELECT application.credit_note_id
            FROM public.credit_note_applications AS application
            WHERE application.invoice_id = v_payment.invoice_id
               OR application.invoice_id IN (
                   SELECT allocation.invoice_id
                   FROM public.payment_allocations AS allocation
                   WHERE allocation.payment_id = p_payment_id
               )
        )
    )
    ORDER BY id FOR UPDATE;
    PERFORM 1 FROM public.payments
    WHERE id IN (
        SELECT refund.payment_id
        FROM public.refunds AS refund
        WHERE refund.id IN (
            SELECT credit_note.refund_id
            FROM public.credit_notes AS credit_note
            WHERE credit_note.id IN (
                SELECT application.credit_note_id
                FROM public.credit_note_applications AS application
                WHERE application.invoice_id = v_payment.invoice_id
                   OR application.invoice_id IN (
                       SELECT allocation.invoice_id
                       FROM public.payment_allocations AS allocation
                       WHERE allocation.payment_id = p_payment_id
                   )
            )
        )
    )
    ORDER BY id FOR UPDATE;
    PERFORM 1 FROM public.academic_years
    WHERE id IN (
        SELECT invoice.academic_year_id
        FROM public.invoices AS invoice
        WHERE invoice.id = v_payment.invoice_id
           OR invoice.id IN (
               SELECT allocation.invoice_id
               FROM public.payment_allocations AS allocation
               WHERE allocation.payment_id = p_payment_id
           )
    ) ORDER BY id FOR UPDATE;
    PERFORM 1 FROM public.terms
    WHERE id IN (
        SELECT invoice.term_id
        FROM public.invoices AS invoice
        WHERE invoice.id = v_payment.invoice_id
           OR invoice.id IN (
               SELECT allocation.invoice_id
               FROM public.payment_allocations AS allocation
               WHERE allocation.payment_id = p_payment_id
           )
    ) ORDER BY id FOR UPDATE;
    PERFORM 1 FROM public.invoice_items
    WHERE invoice_id = v_payment.invoice_id
       OR invoice_id IN (
           SELECT allocation.invoice_id
           FROM public.payment_allocations AS allocation
           WHERE allocation.payment_id = p_payment_id
       )
    ORDER BY id FOR UPDATE;
    PERFORM 1 FROM public.fee_structures
    WHERE id IN (
        SELECT item.fee_structure_id
        FROM public.invoice_items AS item
        WHERE item.invoice_id = v_payment.invoice_id
           OR item.invoice_id IN (
               SELECT allocation.invoice_id
               FROM public.payment_allocations AS allocation
               WHERE allocation.payment_id = p_payment_id
           )
    ) ORDER BY id FOR UPDATE;
    PERFORM 1 FROM public.organizations
    WHERE id IN (
        SELECT fee.organization_id
        FROM public.fee_structures AS fee
        WHERE fee.id IN (
            SELECT item.fee_structure_id
            FROM public.invoice_items AS item
            WHERE item.invoice_id = v_payment.invoice_id
               OR item.invoice_id IN (
                   SELECT allocation.invoice_id
                   FROM public.payment_allocations AS allocation
                   WHERE allocation.payment_id = p_payment_id
               )
        )
    ) ORDER BY id FOR UPDATE;
    PERFORM 1 FROM public.academic_years
    WHERE id IN (
        SELECT fee.academic_year_id
        FROM public.fee_structures AS fee
        WHERE fee.id IN (
            SELECT item.fee_structure_id
            FROM public.invoice_items AS item
            WHERE item.invoice_id = v_payment.invoice_id
               OR item.invoice_id IN (
                   SELECT allocation.invoice_id
                   FROM public.payment_allocations AS allocation
                   WHERE allocation.payment_id = p_payment_id
               )
        )
    ) ORDER BY id FOR UPDATE;

    -- Metadata-only allocation representations are authoritative constituents
    -- too. Lock the exact referenced graph even when payment.invoice_id is NULL.
    PERFORM 1 FROM public.invoices AS invoice
    WHERE invoice.id::text IN (
      SELECT entry.value->>'invoice_id'
      FROM jsonb_array_elements(
        CASE WHEN jsonb_typeof(
          v_payment.metadata->'invoice_allocations'
        ) = 'array' THEN v_payment.metadata->'invoice_allocations'
          ELSE '[]'::jsonb END
      ) AS entry(value)
      WHERE jsonb_typeof(entry.value) = 'object'
        AND jsonb_typeof(entry.value->'invoice_id') = 'string'
    )
    ORDER BY invoice.id FOR UPDATE;
    PERFORM 1 FROM public.students AS student
    WHERE student.id IN (
      SELECT invoice.student_id FROM public.invoices AS invoice
      WHERE invoice.id::text IN (
        SELECT entry.value->>'invoice_id'
        FROM jsonb_array_elements(
          CASE WHEN jsonb_typeof(
            v_payment.metadata->'invoice_allocations'
          ) = 'array' THEN v_payment.metadata->'invoice_allocations'
            ELSE '[]'::jsonb END
        ) AS entry(value)
      )
    ) ORDER BY student.id FOR UPDATE;
    PERFORM 1 FROM public.profiles AS profile
    WHERE profile.id IN (
      SELECT student.profile_id FROM public.students AS student
      JOIN public.invoices AS invoice ON invoice.student_id = student.id
      WHERE invoice.id::text IN (
        SELECT entry.value->>'invoice_id'
        FROM jsonb_array_elements(
          CASE WHEN jsonb_typeof(
            v_payment.metadata->'invoice_allocations'
          ) = 'array' THEN v_payment.metadata->'invoice_allocations'
            ELSE '[]'::jsonb END
        ) AS entry(value)
      )
    ) ORDER BY profile.id FOR UPDATE;
    PERFORM 1 FROM public.organizations AS organization
    WHERE organization.id IN (
      SELECT student.organization_id FROM public.students AS student
      JOIN public.invoices AS invoice ON invoice.student_id = student.id
      WHERE invoice.id::text IN (
        SELECT entry.value->>'invoice_id'
        FROM jsonb_array_elements(
          CASE WHEN jsonb_typeof(
            v_payment.metadata->'invoice_allocations'
          ) = 'array' THEN v_payment.metadata->'invoice_allocations'
            ELSE '[]'::jsonb END
        ) AS entry(value)
      )
    ) ORDER BY organization.id FOR UPDATE;
    PERFORM 1 FROM public.academic_years AS academic_year
    WHERE academic_year.id IN (
      SELECT invoice.academic_year_id FROM public.invoices AS invoice
      WHERE invoice.id::text IN (
        SELECT entry.value->>'invoice_id'
        FROM jsonb_array_elements(
          CASE WHEN jsonb_typeof(
            v_payment.metadata->'invoice_allocations'
          ) = 'array' THEN v_payment.metadata->'invoice_allocations'
            ELSE '[]'::jsonb END
        ) AS entry(value)
      )
    ) ORDER BY academic_year.id FOR UPDATE;
    PERFORM 1 FROM public.terms AS term
    WHERE term.id IN (
      SELECT invoice.term_id FROM public.invoices AS invoice
      WHERE invoice.id::text IN (
        SELECT entry.value->>'invoice_id'
        FROM jsonb_array_elements(
          CASE WHEN jsonb_typeof(
            v_payment.metadata->'invoice_allocations'
          ) = 'array' THEN v_payment.metadata->'invoice_allocations'
            ELSE '[]'::jsonb END
        ) AS entry(value)
      )
    ) ORDER BY term.id FOR UPDATE;
    PERFORM 1 FROM public.invoice_items AS item
    WHERE item.invoice_id::text IN (
      SELECT entry.value->>'invoice_id'
      FROM jsonb_array_elements(
        CASE WHEN jsonb_typeof(
          v_payment.metadata->'invoice_allocations'
        ) = 'array' THEN v_payment.metadata->'invoice_allocations'
          ELSE '[]'::jsonb END
      ) AS entry(value)
    ) ORDER BY item.id FOR UPDATE;
    PERFORM 1 FROM public.fee_structures AS fee
    WHERE fee.id IN (
      SELECT item.fee_structure_id FROM public.invoice_items AS item
      WHERE item.invoice_id::text IN (
        SELECT entry.value->>'invoice_id'
        FROM jsonb_array_elements(
          CASE WHEN jsonb_typeof(
            v_payment.metadata->'invoice_allocations'
          ) = 'array' THEN v_payment.metadata->'invoice_allocations'
            ELSE '[]'::jsonb END
        ) AS entry(value)
      )
    ) ORDER BY fee.id FOR UPDATE;
    PERFORM 1 FROM public.credit_note_applications AS application
    WHERE application.invoice_id::text IN (
      SELECT entry.value->>'invoice_id'
      FROM jsonb_array_elements(
        CASE WHEN jsonb_typeof(
          v_payment.metadata->'invoice_allocations'
        ) = 'array' THEN v_payment.metadata->'invoice_allocations'
          ELSE '[]'::jsonb END
      ) AS entry(value)
    ) ORDER BY application.id FOR UPDATE;
    PERFORM 1 FROM public.credit_notes AS credit_note
    WHERE credit_note.id IN (
      SELECT application.credit_note_id
      FROM public.credit_note_applications AS application
      WHERE application.invoice_id::text IN (
        SELECT entry.value->>'invoice_id'
        FROM jsonb_array_elements(
          CASE WHEN jsonb_typeof(
            v_payment.metadata->'invoice_allocations'
          ) = 'array' THEN v_payment.metadata->'invoice_allocations'
            ELSE '[]'::jsonb END
        ) AS entry(value)
      )
    ) OR credit_note.id::text =
      v_payment.metadata->'overpayment_allocation'->>'credit_note_id'
    ORDER BY credit_note.id FOR UPDATE;
END;
$$;

CREATE OR REPLACE FUNCTION public.assert_finance_payment_coherent(
    p_payment_id uuid,
    p_tenant_id uuid,
    p_lock boolean DEFAULT false
)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF p_lock THEN
        PERFORM public.lock_finance_payment_relations(
            p_payment_id,
            p_tenant_id
        );
    END IF;
    IF NOT public.finance_payment_is_coherent(p_payment_id, p_tenant_id) THEN
        RAISE EXCEPTION USING
            ERRCODE = 'P0001',
            MESSAGE = 'financial payment relation mismatch';
    END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.assert_finance_invoice_coherent(
    p_invoice_id uuid,
    p_tenant_id uuid,
    p_lock boolean DEFAULT false
)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_payment_id uuid;
BEGIN
    IF p_lock THEN
        -- Global finance-writer order is payment -> allocation/relation ->
        -- invoice. Provider settlement already owns the payment first; taking
        -- the invoice first here created the inverse I->P edge and a real
        -- credit-vs-capture deadlock on the same payment/invoice pair.
        FOR v_payment_id IN
            SELECT payment.id
            FROM public.payments AS payment
            WHERE payment.invoice_id = p_invoice_id
               OR EXISTS (
                   SELECT 1
                   FROM public.payment_allocations AS allocation
                   WHERE allocation.payment_id = payment.id
                     AND allocation.invoice_id = p_invoice_id
               )
            ORDER BY payment.id
        LOOP
            PERFORM public.lock_finance_payment_relations(
                v_payment_id,
                p_tenant_id
            );
        END LOOP;
        PERFORM 1 FROM public.invoices
        WHERE id = p_invoice_id AND tenant_id = p_tenant_id
        FOR UPDATE;
    END IF;
    IF NOT public.finance_invoice_is_coherent(p_invoice_id, p_tenant_id) THEN
        RAISE EXCEPTION USING
            ERRCODE = 'P0001',
            MESSAGE = 'financial invoice relation mismatch';
    END IF;
END;
$$;

-- Private transaction helper: a canonical caller must write the matching
-- allocation/credit-note constituent in the same transaction and run the final
-- relation assertion before commit. It is never granted as a standalone RPC.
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
SET search_path = ''
AS $$
BEGIN
    IF p_invoice_id IS NULL OR p_tenant_id IS NULL OR p_amount IS NULL OR
       p_amount <= 0 OR round(p_amount, 2) <> p_amount THEN
        RAISE EXCEPTION USING ERRCODE = '22023',
            MESSAGE = 'invalid invoice credit input';
    END IF;
    PERFORM public.lock_finance_tenant_writer(p_tenant_id);
    IF NOT EXISTS (
        SELECT 1 FROM public.invoices AS invoice
        WHERE invoice.id = p_invoice_id
          AND invoice.tenant_id = p_tenant_id
    ) THEN
        RETURN;
    END IF;

    -- This assertion owns the payment-first global lock sequence and finishes
    -- by locking the invoice. Do not introduce an invoice lock before it.
    PERFORM public.assert_finance_invoice_coherent(
        p_invoice_id,
        p_tenant_id,
        true
    );

    RETURN QUERY
    UPDATE public.invoices AS invoice
    SET
        amount_paid = COALESCE(invoice.amount_paid, 0) + p_amount,
        status = CASE
            WHEN COALESCE(invoice.amount_paid, 0) + p_amount >=
                invoice.total_amount THEN 'paid'
            WHEN COALESCE(invoice.amount_paid, 0) + p_amount > 0 THEN 'partial'
            ELSE 'pending'
        END,
        balance = invoice.total_amount -
            (COALESCE(invoice.amount_paid, 0) + p_amount),
        updated_at = now()
    WHERE invoice.id = p_invoice_id
      AND invoice.tenant_id = p_tenant_id
      AND invoice.deleted_at IS NULL
      AND invoice.status NOT IN ('cancelled', 'void', 'refunded')
      AND COALESCE(invoice.amount_paid, 0) + p_amount <=
          invoice.total_amount
    RETURNING
        invoice.id,
        invoice.amount_paid,
        invoice.total_amount,
        invoice.status;
END;
$$;

-- Reverse every durable invoice effect owned by one captured payment before
-- unlinking it. The count equality checks are deliberately redundant: a
-- foreign-tenant, non-positive, missing-invoice, under-credited, or undeleted
-- allocation aborts the surrounding quarantine transaction.
CREATE OR REPLACE FUNCTION public.reverse_captured_fee_allocations(
    p_payment_id uuid,
    p_tenant_id uuid,
    p_processed_at timestamptz DEFAULT NULL
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_allocations bigint;
    v_valid_allocations bigint;
    v_allocation_invoices bigint;
    v_reversed_invoices bigint;
    v_deleted_allocations bigint;
    v_unlinked_payments bigint;
    v_related_payment_id uuid;
    v_direct_payment public.payments%ROWTYPE;
    v_direct_reversed bigint;
    v_local_date date;
    v_reversed_invoice_ids uuid[];
    v_target_effect numeric;
    v_target_allocation_amount numeric;
BEGIN
    SELECT payment.* INTO v_direct_payment
    FROM public.payments AS payment
    WHERE payment.id = p_payment_id
      AND payment.tenant_id = p_tenant_id
    FOR UPDATE;
    IF NOT FOUND THEN
      RETURN 0;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM public.payment_allocations AS allocation
      WHERE allocation.payment_id = p_payment_id
    ) THEN
      IF v_direct_payment.invoice_id IS NULL THEN
        RETURN 0;
      END IF;
      IF v_direct_payment.status NOT IN ('pending', 'completed')
         OR v_direct_payment.deleted_at IS NOT NULL
         OR (CASE WHEN jsonb_typeof(v_direct_payment.metadata) = 'object'
              THEN v_direct_payment.metadata ELSE '{}'::jsonb END
              ?| ARRAY['invoice_allocations', 'overpayment_allocation']) THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001',
          MESSAGE = 'captured fee direct-credit reversal was not exact';
      END IF;

      PERFORM 1
      FROM public.invoices AS invoice
      WHERE invoice.id = v_direct_payment.invoice_id
        AND invoice.tenant_id = p_tenant_id
      FOR UPDATE;
      IF NOT FOUND THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001',
          MESSAGE = 'captured fee direct-credit reversal was not exact';
      END IF;

      SELECT (
        COALESCE(p_processed_at, CURRENT_TIMESTAMP) AT TIME ZONE COALESCE(
          (
            SELECT name FROM pg_timezone_names
            WHERE name = tenant.timezone
          ),
          'UTC'
        )
      )::date
      INTO v_local_date
      FROM public.tenants AS tenant
      WHERE tenant.id = p_tenant_id;
      IF NOT FOUND THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001',
          MESSAGE = 'captured fee direct-credit reversal was not exact';
      END IF;

      v_direct_reversed := 0;
      IF v_direct_payment.status = 'completed' THEN
        v_target_effect := public.finance_payment_net_amount(
          p_payment_id,
          p_tenant_id
        );
        IF v_target_effect IS NULL
           OR v_target_effect < 0
           OR v_target_effect > v_direct_payment.amount THEN
          RAISE EXCEPTION USING ERRCODE = 'P0001',
            MESSAGE = 'captured fee direct-credit reversal was not exact';
        END IF;
        UPDATE public.invoices AS invoice
        SET amount_paid = COALESCE(invoice.amount_paid, 0) -
              v_target_effect,
            balance = invoice.total_amount -
              (COALESCE(invoice.amount_paid, 0) - v_target_effect),
            status = CASE
              WHEN COALESCE(invoice.amount_paid, 0) -
                  v_target_effect <= 0
                THEN CASE WHEN invoice.due_date < v_local_date
                  THEN 'overdue' ELSE 'pending' END
              WHEN COALESCE(invoice.amount_paid, 0) -
                  v_target_effect >= invoice.total_amount THEN 'paid'
              ELSE 'partial'
            END,
            updated_at = COALESCE(p_processed_at, CURRENT_TIMESTAMP)
        WHERE invoice.id = v_direct_payment.invoice_id
          AND invoice.tenant_id = p_tenant_id
          AND COALESCE(invoice.amount_paid, 0) >= v_target_effect;
        GET DIAGNOSTICS v_direct_reversed = ROW_COUNT;
        IF v_direct_reversed <> 1 THEN
          RAISE EXCEPTION USING ERRCODE = 'P0001',
            MESSAGE = 'captured fee direct-credit reversal was not exact';
        END IF;
      END IF;

      UPDATE public.payments AS payment
      SET invoice_id = NULL,
          updated_at = COALESCE(p_processed_at, CURRENT_TIMESTAMP)
      WHERE payment.id = p_payment_id
        AND payment.tenant_id = p_tenant_id
        AND payment.status = v_direct_payment.status
        AND payment.invoice_id = v_direct_payment.invoice_id;
      GET DIAGNOSTICS v_unlinked_payments = ROW_COUNT;
      IF v_unlinked_payments <> 1
         OR NOT public.finance_invoice_is_coherent(
           v_direct_payment.invoice_id,
           p_tenant_id
         ) THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001',
          MESSAGE = 'captured fee direct-credit reversal was not exact';
      END IF;
      RETURN 0;
    END IF;

    IF v_direct_payment.status <> 'completed'
       OR v_direct_payment.deleted_at IS NOT NULL
       OR v_direct_payment.amount <= 0
       OR (CASE WHEN jsonb_typeof(v_direct_payment.metadata) = 'object'
            THEN v_direct_payment.metadata ELSE '{}'::jsonb END
            ?| ARRAY['invoice_allocations', 'overpayment_allocation']) THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001',
        MESSAGE = 'captured fee allocation reversal was not exact';
    END IF;
    v_target_effect := public.finance_payment_net_amount(
      p_payment_id,
      p_tenant_id
    );
    IF v_target_effect IS NULL
       OR v_target_effect <= 0
       OR v_target_effect > v_direct_payment.amount THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001',
        MESSAGE = 'captured fee allocation reversal was not exact';
    END IF;

    -- Lock every payment representation that contributes to the target
    -- invoice before proving the scalar equation. The tenant advisory lock is
    -- already held by callers, and sorted payment locks keep local order fixed.
    FOR v_related_payment_id IN
      SELECT DISTINCT payment.id
      FROM public.payments AS payment
      WHERE payment.invoice_id IN (
          SELECT allocation.invoice_id
          FROM public.payment_allocations AS allocation
          WHERE allocation.payment_id = p_payment_id
        )
         OR EXISTS (
          SELECT 1
          FROM public.payment_allocations AS related_allocation
          WHERE related_allocation.payment_id = payment.id
            AND related_allocation.invoice_id IN (
              SELECT target_allocation.invoice_id
              FROM public.payment_allocations AS target_allocation
              WHERE target_allocation.payment_id = p_payment_id
            )
        )
         OR EXISTS (
          SELECT 1
          FROM jsonb_array_elements(
            CASE WHEN jsonb_typeof(
              payment.metadata->'invoice_allocations'
            ) = 'array' THEN payment.metadata->'invoice_allocations'
              ELSE '[]'::jsonb END
          ) AS entry(value)
          WHERE entry.value->>'invoice_id' IN (
            SELECT target_allocation.invoice_id::text
            FROM public.payment_allocations AS target_allocation
            WHERE target_allocation.payment_id = p_payment_id
          )
        )
      ORDER BY payment.id
    LOOP
      PERFORM public.lock_finance_payment_relations(
        v_related_payment_id,
        p_tenant_id
      );
    END LOOP;

    WITH tenant_clock AS MATERIALIZED (
      SELECT (
        COALESCE(p_processed_at, CURRENT_TIMESTAMP) AT TIME ZONE COALESCE(
          (
            SELECT name FROM pg_timezone_names
            WHERE name = tenant.timezone
          ),
          'UTC'
        )
      )::date AS local_date
      FROM public.tenants AS tenant
      WHERE tenant.id = p_tenant_id
    ),
    locked_allocations AS MATERIALIZED (
      SELECT allocation.id, allocation.tenant_id, allocation.invoice_id,
             allocation.amount
      FROM public.payment_allocations AS allocation
      WHERE allocation.payment_id = p_payment_id
      FOR UPDATE OF allocation
    ),
    valid_allocations AS MATERIALIZED (
      SELECT allocation.id, allocation.invoice_id, allocation.amount
      FROM locked_allocations AS allocation
      JOIN public.invoices AS invoice
        ON invoice.id = allocation.invoice_id
       AND invoice.tenant_id = p_tenant_id
      WHERE allocation.tenant_id = p_tenant_id
        AND allocation.amount > 0
    ),
    allocation_totals AS MATERIALIZED (
      SELECT allocation.invoice_id, sum(allocation.amount) AS amount
      FROM valid_allocations AS allocation
      GROUP BY allocation.invoice_id
    ),
    reversed AS (
      UPDATE public.invoices AS invoice
      SET amount_paid = COALESCE(invoice.amount_paid, 0) - totals.amount,
          balance = invoice.total_amount -
            (COALESCE(invoice.amount_paid, 0) - totals.amount),
          status = CASE
            WHEN COALESCE(invoice.amount_paid, 0) - totals.amount <= 0
              THEN CASE WHEN invoice.due_date < clock.local_date
                THEN 'overdue' ELSE 'pending' END
            WHEN COALESCE(invoice.amount_paid, 0) - totals.amount >=
              invoice.total_amount THEN 'paid'
            ELSE 'partial'
          END,
          updated_at = COALESCE(p_processed_at, CURRENT_TIMESTAMP)
      FROM allocation_totals AS totals
      CROSS JOIN tenant_clock AS clock
      WHERE invoice.id = totals.invoice_id
        AND invoice.tenant_id = p_tenant_id
        AND COALESCE(invoice.amount_paid, 0) >= totals.amount
      RETURNING invoice.id
    ),
    deleted AS (
      DELETE FROM public.payment_allocations AS allocation
      USING valid_allocations AS valid, reversed
      WHERE allocation.id = valid.id
        AND allocation.invoice_id = reversed.id
      RETURNING allocation.id
    ),
    unlinked AS (
      UPDATE public.payments AS payment
      SET invoice_id = NULL,
          updated_at = COALESCE(p_processed_at, CURRENT_TIMESTAMP)
      WHERE payment.id = p_payment_id
        AND payment.tenant_id = p_tenant_id
        AND payment.status = 'completed'
        AND payment.deleted_at IS NULL
        AND (SELECT count(*) FROM deleted) =
          (SELECT count(*) FROM valid_allocations)
      RETURNING payment.id
    )
    SELECT
      (SELECT count(*) FROM locked_allocations),
      (SELECT count(*) FROM valid_allocations),
      (SELECT count(*) FROM allocation_totals),
      (SELECT count(*) FROM reversed),
      (SELECT count(*) FROM deleted),
      (SELECT count(*) FROM unlinked),
      (SELECT array_agg(reversed.id ORDER BY reversed.id) FROM reversed),
      (SELECT sum(valid.amount) FROM valid_allocations AS valid)
    INTO v_allocations, v_valid_allocations, v_allocation_invoices,
         v_reversed_invoices, v_deleted_allocations, v_unlinked_payments,
         v_reversed_invoice_ids, v_target_allocation_amount;

    IF v_allocations IS NULL
       OR v_allocations <> v_valid_allocations
       OR v_allocation_invoices <> v_reversed_invoices
       OR v_allocations <> v_deleted_allocations
       OR v_unlinked_payments <> 1
       OR v_target_allocation_amount IS DISTINCT FROM v_target_effect THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001',
            MESSAGE = 'captured fee allocation reversal was not exact';
    END IF;

    FOREACH v_related_payment_id IN ARRAY v_reversed_invoice_ids
    LOOP
      IF NOT public.finance_invoice_is_coherent(
        v_related_payment_id,
        p_tenant_id
      ) THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001',
          MESSAGE = 'captured fee allocation reversal was not exact';
      END IF;
    END LOOP;
    IF v_direct_payment.invoice_id IS NOT NULL
       AND NOT (v_direct_payment.invoice_id = ANY(v_reversed_invoice_ids))
       AND NOT public.finance_invoice_is_coherent(
         v_direct_payment.invoice_id,
         p_tenant_id
       ) THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001',
        MESSAGE = 'captured fee allocation reversal was not exact';
    END IF;
    RETURN v_allocations;
END;
$$;

-- Provider-confirmed cash is different from a pure ledger credit: when the
-- locked relation is unsafe, preserve terminal provider truth but detach it
-- from the invoice and make it discoverable to reconciliation. Replays return
-- the same explicit outcome without re-crediting or duplicating allocations.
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
    v_payment public.payments%ROWTYPE;
    v_invoice_status text;
    v_invoice_amount_paid numeric;
    v_invoice_total_amount numeric;
    v_remaining_balance numeric;
    v_review_reason text;
    v_metadata jsonb;
    v_credited_invoice_id uuid;
    v_processed_at timestamptz := COALESCE(p_processed_at, now());
BEGIN
    IF p_payment_id IS NULL OR p_tenant_id IS NULL OR
       (p_metadata IS NOT NULL AND jsonb_typeof(p_metadata) <> 'object') THEN
        RAISE EXCEPTION USING ERRCODE = '22023',
            MESSAGE = 'invalid mobile-money fee settlement input';
    END IF;
    PERFORM public.lock_finance_tenant_writer(p_tenant_id);

    SELECT payment.*
    INTO v_payment
    FROM public.payments AS payment
    WHERE payment.id = p_payment_id
      AND payment.tenant_id = p_tenant_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN 'unchanged';
    END IF;
    IF v_payment.status <> 'pending' THEN
        IF v_payment.status <> 'completed' THEN
            RETURN 'unchanged';
        END IF;
        PERFORM public.lock_finance_payment_relations(
            p_payment_id,
            p_tenant_id
        );
        IF (
          COALESCE(v_payment.metadata->>'needs_review', 'false') = 'true'
          AND v_payment.metadata->>'quarantine_kind' = 'captured_cash'
        )
        OR NOT public.finance_payment_is_coherent(
            p_payment_id,
            p_tenant_id
        ) OR EXISTS (
            SELECT 1
            FROM public.payment_allocations AS allocation
            JOIN public.invoices AS invoice
              ON invoice.id = allocation.invoice_id
            WHERE allocation.payment_id = p_payment_id
            GROUP BY invoice.id, invoice.amount_paid
            HAVING COALESCE(invoice.amount_paid, 0) < sum(allocation.amount)
        ) THEN
            PERFORM public.reverse_captured_fee_allocations(
                p_payment_id,
                p_tenant_id,
                v_processed_at
            );
            UPDATE public.payments AS payment
            SET
                status = 'completed',
                invoice_id = NULL,
                metadata = CASE
                    WHEN jsonb_typeof(payment.metadata) = 'object'
                    THEN payment.metadata ELSE '{}'::jsonb END
                  || CASE WHEN jsonb_typeof(p_metadata) = 'object'
                    THEN p_metadata ELSE '{}'::jsonb END
                  || jsonb_build_object(
                    'needs_review', true,
                    'quarantine_kind', 'captured_cash',
                    'review_reason', COALESCE(
                      payment.metadata->>'review_reason',
                      'settlement_constituents_inconsistent'
                    ),
                    'original_invoice_id', COALESCE(
                      payment.metadata->'original_invoice_id',
                      to_jsonb(v_payment.invoice_id)
                    ),
                    'quarantined_at', v_processed_at
                  ),
                updated_at = v_processed_at
            WHERE payment.id = p_payment_id
              AND payment.tenant_id = p_tenant_id
              AND payment.status = 'completed';
            RETURN 'quarantined';
        END IF;
        RETURN 'settled';
    END IF;

    v_metadata :=
        CASE WHEN jsonb_typeof(v_payment.metadata) = 'object'
            THEN v_payment.metadata ELSE '{}'::jsonb END
        || CASE WHEN jsonb_typeof(p_metadata) = 'object'
            THEN p_metadata ELSE '{}'::jsonb END;
    -- A retry-exhausted pending row may carry review debt even though no cash
    -- was captured. Once the exact provider callback wins the locked claim,
    -- those stale flags cannot survive and make the next replay reverse a
    -- newly valid allocation. Captured-cash quarantine is written only below.
    v_metadata := v_metadata
        - 'needs_review'
        - 'review_reason'
        - 'quarantine_kind'
        - 'quarantined_at';

    PERFORM public.lock_finance_payment_relations(p_payment_id, p_tenant_id);
    IF NOT public.finance_payment_is_coherent(p_payment_id, p_tenant_id)
       OR EXISTS (
           SELECT 1
           FROM public.payment_allocations AS allocation
           WHERE allocation.payment_id = p_payment_id
       ) THEN
        PERFORM public.reverse_captured_fee_allocations(
            p_payment_id,
            p_tenant_id,
            v_processed_at
        );
        UPDATE public.payments AS payment
        SET
            status = 'completed',
            invoice_id = NULL,
            metadata = v_metadata || jsonb_build_object(
                'needs_review', true,
                'quarantine_kind', 'captured_cash',
                'review_reason', 'financial_relation_mismatch',
                'original_invoice_id', v_payment.invoice_id,
                'quarantined_at', v_processed_at
            ),
            updated_at = v_processed_at
        WHERE payment.id = p_payment_id
          AND payment.tenant_id = p_tenant_id;
        RETURN 'quarantined';
    END IF;

    IF v_payment.invoice_id IS NOT NULL THEN
        PERFORM 1
        FROM public.invoices AS invoice
        WHERE invoice.id = v_payment.invoice_id
          AND invoice.tenant_id = p_tenant_id
        FOR UPDATE;

        IF NOT FOUND
           OR NOT public.finance_invoice_is_coherent(
               v_payment.invoice_id,
               p_tenant_id
           ) THEN
            UPDATE public.payments AS payment
            SET
                status = 'completed',
                invoice_id = NULL,
                metadata = v_metadata || jsonb_build_object(
                    'needs_review', true,
                    'quarantine_kind', 'captured_cash',
                    'review_reason', 'financial_relation_mismatch',
                    'original_invoice_id', v_payment.invoice_id,
                    'quarantined_at', v_processed_at
                ),
                updated_at = v_processed_at
            WHERE payment.id = p_payment_id
              AND payment.tenant_id = p_tenant_id;
            RETURN 'quarantined';
        END IF;

        SELECT
            invoice.status,
            COALESCE(invoice.amount_paid, 0),
            invoice.total_amount
        INTO
            v_invoice_status,
            v_invoice_amount_paid,
            v_invoice_total_amount
        FROM public.invoices AS invoice
        WHERE invoice.id = v_payment.invoice_id
          AND invoice.tenant_id = p_tenant_id;

        v_remaining_balance :=
            v_invoice_total_amount - v_invoice_amount_paid;
        IF lower(COALESCE(v_invoice_status, '')) IN (
            'paid', 'cancelled', 'void', 'refunded'
        ) OR v_remaining_balance <= 0
          OR v_payment.amount > v_remaining_balance THEN
            v_review_reason := CASE
                WHEN lower(COALESCE(v_invoice_status, '')) IN (
                    'paid', 'cancelled', 'void', 'refunded'
                ) OR v_remaining_balance <= 0
                    THEN 'late_payment_for_terminal_invoice'
                ELSE 'late_payment_exceeds_invoice_balance'
            END;
            UPDATE public.payments AS payment
            SET
                status = 'completed',
                invoice_id = NULL,
                metadata = v_metadata || jsonb_build_object(
                    'needs_review', true,
                    'quarantine_kind', 'captured_cash',
                    'review_reason', v_review_reason,
                    'original_invoice_id', v_payment.invoice_id,
                    'linked_invoice_status', v_invoice_status,
                    'quarantined_at', v_processed_at
                ),
                updated_at = v_processed_at
            WHERE payment.id = p_payment_id
              AND payment.tenant_id = p_tenant_id;
            RETURN 'quarantined';
        END IF;
    END IF;

    IF v_payment.invoice_id IS NOT NULL THEN
        -- Credit while the locked payment is still pending and constituent-free,
        -- then publish payment+allocation and prove the completed graph. This
        -- keeps every intermediate predicate coherent inside one transaction.
        SELECT credited.id
        INTO v_credited_invoice_id
        FROM public.credit_invoice_amount_paid(
            v_payment.invoice_id,
            p_tenant_id,
            v_payment.amount
        ) AS credited;
        IF v_credited_invoice_id IS NULL THEN
            RAISE EXCEPTION USING
                ERRCODE = 'P0001',
                MESSAGE = 'linked fee invoice was not creditable';
        END IF;

        UPDATE public.payments AS payment
        SET
            status = 'completed',
            metadata = v_metadata,
            updated_at = v_processed_at
        WHERE payment.id = p_payment_id
          AND payment.tenant_id = p_tenant_id
          AND payment.status = 'pending';

        INSERT INTO public.payment_allocations (
            tenant_id,
            payment_id,
            invoice_id,
            amount
        ) VALUES (
            p_tenant_id,
            p_payment_id,
            v_payment.invoice_id,
            v_payment.amount
        );

        PERFORM public.assert_finance_payment_coherent(
            p_payment_id,
            p_tenant_id,
            false
        );
        PERFORM public.assert_finance_invoice_coherent(
            v_payment.invoice_id,
            p_tenant_id,
            false
        );
    ELSE
        UPDATE public.payments AS payment
        SET
            status = 'completed',
            metadata = v_metadata,
            updated_at = v_processed_at
        WHERE payment.id = p_payment_id
          AND payment.tenant_id = p_tenant_id
          AND payment.status = 'pending';

    END IF;
    RETURN 'settled';
END;
$$;

CREATE OR REPLACE FUNCTION public.materialize_finance_reminder_invoice(
    p_invoice_id uuid,
    p_tenant_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_result jsonb;
BEGIN
    IF p_invoice_id IS NULL OR p_tenant_id IS NULL THEN
        RAISE EXCEPTION USING ERRCODE = '22023',
            MESSAGE = 'invalid reminder invoice materialization input';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.invoices AS invoice
        WHERE invoice.id = p_invoice_id
          AND invoice.tenant_id = p_tenant_id
          AND invoice.deleted_at IS NULL
    ) THEN
        RETURN NULL;
    END IF;
    IF NOT public.finance_invoice_is_coherent(p_invoice_id, p_tenant_id) THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001',
            MESSAGE = 'finance invoice relation mismatch';
    END IF;
    SELECT jsonb_build_object(
        'id', invoice.id,
        'tenant_id', invoice.tenant_id,
        'organization_id', invoice.organization_id,
        'student_id', invoice.student_id,
        'total_amount', invoice.total_amount::numeric(15, 2)::text,
        'amount_paid', COALESCE(invoice.amount_paid, 0)::numeric(15, 2)::text,
        'status', invoice.status,
        'currency', invoice.currency,
        'due_date', invoice.due_date,
        'student', jsonb_build_object(
            'organization_id', student.organization_id,
            'first_name', student.first_name,
            'last_name', student.last_name,
            'profile', CASE WHEN profile.id IS NULL THEN NULL ELSE
                jsonb_build_object('email', profile.email, 'phone', profile.phone)
            END
        )
    ) INTO v_result
    FROM public.invoices AS invoice
    JOIN public.students AS student ON student.id = invoice.student_id
    LEFT JOIN public.profiles AS profile ON profile.id = student.profile_id
    WHERE invoice.id = p_invoice_id
      AND invoice.tenant_id = p_tenant_id
      AND invoice.deleted_at IS NULL;
    RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.materialize_finance_receipt_payment(
    p_payment_id uuid,
    p_tenant_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_result jsonb;
BEGIN
    IF p_payment_id IS NULL OR p_tenant_id IS NULL THEN
        RAISE EXCEPTION USING ERRCODE = '22023',
            MESSAGE = 'invalid receipt payment materialization input';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.payments AS payment
        WHERE payment.id = p_payment_id
          AND payment.tenant_id = p_tenant_id
          AND payment.deleted_at IS NULL
          AND COALESCE(payment.metadata->>'needs_review', 'false') <> 'true'
    ) THEN
        RETURN NULL;
    END IF;
    IF NOT public.finance_payment_is_coherent(p_payment_id, p_tenant_id) THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001',
            MESSAGE = 'finance payment relation mismatch';
    END IF;
    SELECT jsonb_build_object(
        'id', payment.id,
        'tenant_id', payment.tenant_id,
        'amount', payment.amount::numeric(15, 2)::text,
        'currency', payment.currency,
        'payment_method', payment.payment_method,
        'payment_reference', payment.payment_reference,
        'payment_date', payment.payment_date,
        'receipt_number', payment.receipt_number,
        'student_id', payment.student_id,
        'status', payment.status,
        'student', jsonb_build_object(
            'first_name', student.first_name,
            'last_name', student.last_name,
            'admission_number', student.admission_number,
            'profile_id', student.profile_id,
            'organization_id', student.organization_id
        )
    ) INTO v_result
    FROM public.payments AS payment
    JOIN public.students AS student ON student.id = payment.student_id
    WHERE payment.id = p_payment_id
      AND payment.tenant_id = p_tenant_id
      AND payment.deleted_at IS NULL
      AND COALESCE(payment.metadata->>'needs_review', 'false') <> 'true';
    RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.materialize_finance_reminder_invoice_page(
    p_tenant_id uuid,
    p_due_date date,
    p_after_id uuid,
    p_cutoff_id uuid,
    p_generation text,
    p_limit integer
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_cutoff_id uuid;
    v_generation text;
    v_rows jsonb;
    v_next_after_id uuid;
    v_total bigint;
BEGIN
    IF p_tenant_id IS NULL OR p_due_date IS NULL OR p_limit IS NULL OR
       p_limit < 1 OR p_limit > 100 THEN
        RAISE EXCEPTION USING ERRCODE = '22023',
            MESSAGE = 'reminder page must be between 1 and 100 rows';
    END IF;
    IF p_generation IS NOT NULL AND p_generation !~ '^[0-9]+$' THEN
        RAISE EXCEPTION USING ERRCODE = '22023',
            MESSAGE = 'invalid reminder materialization generation';
    END IF;
    IF (
        p_after_id IS NULL AND
        (p_cutoff_id IS NOT NULL OR p_generation IS NOT NULL)
    ) OR (
        p_after_id IS NOT NULL AND
        (p_cutoff_id IS NULL OR p_generation IS NULL)
    ) THEN
        RAISE EXCEPTION USING ERRCODE = '22023',
            MESSAGE = 'reminder continuation requires an exact cursor, cutoff, and generation tuple';
    END IF;

    SELECT COALESCE(p_cutoff_id, invoice.id)
    INTO v_cutoff_id
    FROM public.invoices AS invoice
    WHERE invoice.tenant_id = p_tenant_id
      AND invoice.deleted_at IS NULL
      AND invoice.status IN ('pending', 'partial', 'overdue')
      AND invoice.due_date = p_due_date
    ORDER BY invoice.id DESC
    LIMIT 1;

    IF EXISTS (
        SELECT 1
        FROM public.invoices AS invoice
        WHERE invoice.tenant_id = p_tenant_id
          AND invoice.deleted_at IS NULL
          AND invoice.status IN ('pending', 'partial', 'overdue')
          AND invoice.due_date = p_due_date
          AND (v_cutoff_id IS NULL OR invoice.id <= v_cutoff_id)
          AND NOT public.finance_invoice_is_coherent(invoice.id, p_tenant_id)
    ) THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001',
            MESSAGE = 'financial reminder cohort relation mismatch';
    END IF;

    SELECT COALESCE(generation.revision, 0)::text
    INTO v_generation
    FROM (SELECT 1) AS seed
    LEFT JOIN public.finance_materialization_generations AS generation
      ON generation.tenant_id = p_tenant_id;
    SELECT count(*) INTO v_total
    FROM public.invoices AS invoice
    WHERE invoice.tenant_id = p_tenant_id
      AND invoice.deleted_at IS NULL
      AND invoice.status IN ('pending', 'partial', 'overdue')
      AND invoice.due_date = p_due_date
      AND (v_cutoff_id IS NULL OR invoice.id <= v_cutoff_id);

    IF p_generation IS NOT NULL AND p_generation <> v_generation THEN
        RAISE EXCEPTION USING ERRCODE = '40001',
            MESSAGE = 'reminder materialization generation changed';
    END IF;

    SELECT COALESCE(jsonb_agg(page.payload ORDER BY page.id), '[]'::jsonb)
    INTO v_rows
    FROM (
        SELECT invoice.id, jsonb_build_object(
            'id', invoice.id,
            'tenant_id', invoice.tenant_id,
            'total_amount', invoice.total_amount::numeric(15, 2)::text,
            'amount_paid', COALESCE(invoice.amount_paid, 0)::numeric(15, 2)::text,
            'currency', invoice.currency,
            'due_date', invoice.due_date,
            'student_id', invoice.student_id,
            'student', jsonb_build_object(
                'first_name', student.first_name,
                'last_name', student.last_name,
                'guardian_phone', student.guardian_phone,
                'guardian_email', student.guardian_email,
                'profile', CASE WHEN profile.id IS NULL THEN NULL ELSE
                    jsonb_build_object('email', profile.email, 'phone', profile.phone)
                END
            )
        ) AS payload
        FROM public.invoices AS invoice
        JOIN public.students AS student ON student.id = invoice.student_id
        LEFT JOIN public.profiles AS profile ON profile.id = student.profile_id
        WHERE invoice.tenant_id = p_tenant_id
          AND invoice.deleted_at IS NULL
          AND invoice.status IN ('pending', 'partial', 'overdue')
          AND invoice.due_date = p_due_date
          AND (v_cutoff_id IS NULL OR invoice.id <= v_cutoff_id)
          AND (p_after_id IS NULL OR invoice.id > p_after_id)
        ORDER BY invoice.id
        LIMIT p_limit
    ) AS page;

    SELECT (row->>'id')::uuid INTO v_next_after_id
    FROM jsonb_array_elements(v_rows) AS row
    ORDER BY (row->>'id')::uuid DESC LIMIT 1;

    RETURN jsonb_build_object(
        'rows', v_rows,
        'generation', v_generation,
        'cutoff_id', v_cutoff_id,
        'next_after_id', v_next_after_id,
        'has_more', v_next_after_id IS NOT NULL AND EXISTS (
            SELECT 1 FROM public.invoices AS invoice
            WHERE invoice.tenant_id = p_tenant_id
              AND invoice.deleted_at IS NULL
              AND invoice.status IN ('pending', 'partial', 'overdue')
              AND invoice.due_date = p_due_date
              AND invoice.id > v_next_after_id
              AND invoice.id <= v_cutoff_id
        ),
        'total', v_total
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.materialize_finance_report_page(
    p_tenant_id uuid,
    p_report_type text,
    p_organization_ids uuid[],
    p_student_id uuid,
    p_start_date date,
    p_end_date date,
    p_after_id uuid,
    p_cutoff_id uuid,
    p_generation text,
    p_limit integer,
    p_filter_identity text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_cutoff_id uuid;
    v_generation text;
    v_rows jsonb;
    v_next_after_id uuid;
    v_total bigint;
    v_filter_identity text;
BEGIN
    IF p_tenant_id IS NULL OR p_report_type IS NULL OR
       p_report_type NOT IN ('fee_collection', 'financial') THEN
        RAISE EXCEPTION USING ERRCODE = '22023',
            MESSAGE = 'unsupported finance report materialization';
    END IF;
    IF p_limit IS NULL OR p_limit < 1 OR p_limit > 1000 THEN
        RAISE EXCEPTION USING ERRCODE = '22023',
            MESSAGE = 'finance report page must be between 1 and 1000 rows';
    END IF;
    IF p_generation IS NOT NULL AND p_generation !~ '^[0-9]+$' THEN
        RAISE EXCEPTION USING ERRCODE = '22023',
            MESSAGE = 'invalid finance report generation';
    END IF;
    IF p_organization_ids IS NOT NULL AND
       array_position(p_organization_ids, NULL) IS NOT NULL THEN
        RAISE EXCEPTION USING ERRCODE = '22023',
            MESSAGE = 'finance report organization scope contains null';
    END IF;
    SELECT md5(concat_ws('|',
      p_tenant_id::text,
      p_report_type,
      CASE WHEN p_organization_ids IS NULL THEN '<all>' ELSE
        '<scoped>:' || COALESCE((
          SELECT string_agg(organization_id::text, ',' ORDER BY organization_id)
          FROM unnest(p_organization_ids) AS organization_id
        ), '') END,
      COALESCE(p_student_id::text, '<all>'),
      COALESCE(p_start_date::text, '<start>'),
      COALESCE(p_end_date::text, '<end>')
    )) INTO v_filter_identity;
    IF p_filter_identity IS NOT NULL AND
       p_filter_identity <> v_filter_identity THEN
        RAISE EXCEPTION USING ERRCODE = '22023',
            MESSAGE = 'finance report continuation filter identity changed';
    END IF;
    IF (
        p_after_id IS NULL AND
        (p_cutoff_id IS NOT NULL OR p_generation IS NOT NULL OR
         p_filter_identity IS NOT NULL)
    ) OR (
        p_after_id IS NOT NULL AND
        (p_cutoff_id IS NULL OR p_generation IS NULL OR
         p_filter_identity IS NULL)
    ) THEN
        RAISE EXCEPTION USING ERRCODE = '22023',
            MESSAGE = 'finance report continuation requires an exact cursor, cutoff, and generation tuple';
    END IF;
    IF p_start_date IS NOT NULL AND p_end_date IS NOT NULL AND
       p_start_date > p_end_date THEN
        RAISE EXCEPTION USING ERRCODE = '22023',
            MESSAGE = 'finance report date range is reversed';
    END IF;

    IF p_report_type = 'fee_collection' THEN
        -- Quarantined captured cash is intentionally outside ordinary revenue
        -- analytics. It remains visible through the ops-only RPC below.
        SELECT COALESCE(p_cutoff_id, payment.id)
        INTO v_cutoff_id
        FROM public.payments AS payment
        JOIN public.students AS student ON student.id = payment.student_id
        WHERE payment.tenant_id = p_tenant_id
          AND payment.status = 'completed'
          AND payment.deleted_at IS NULL
          AND COALESCE(payment.metadata->>'needs_review', 'false') <> 'true'
          AND (p_student_id IS NULL OR payment.student_id = p_student_id)
          AND (p_start_date IS NULL OR payment.payment_date >= p_start_date)
          AND (p_end_date IS NULL OR payment.payment_date <= p_end_date)
          AND (
              p_organization_ids IS NULL
              OR student.organization_id = ANY(p_organization_ids)
          )
        ORDER BY payment.id DESC LIMIT 1;

        IF EXISTS (
            SELECT 1
            FROM public.payments AS payment
            JOIN public.students AS student ON student.id = payment.student_id
            WHERE payment.tenant_id = p_tenant_id
              AND payment.status = 'completed'
              AND payment.deleted_at IS NULL
              AND COALESCE(payment.metadata->>'needs_review', 'false') <> 'true'
              AND (p_student_id IS NULL OR payment.student_id = p_student_id)
              AND (p_start_date IS NULL OR payment.payment_date >= p_start_date)
              AND (p_end_date IS NULL OR payment.payment_date <= p_end_date)
              AND (v_cutoff_id IS NULL OR payment.id <= v_cutoff_id)
              AND (
                  p_organization_ids IS NULL
                  OR student.organization_id = ANY(p_organization_ids)
              )
              AND NOT public.finance_payment_is_coherent(
                  payment.id,
                  p_tenant_id
              )
        ) THEN
            RAISE EXCEPTION USING ERRCODE = 'P0001',
                MESSAGE = 'fee report cohort relation mismatch';
        END IF;

        SELECT COALESCE(generation.revision, 0)::text
        INTO v_generation
        FROM (SELECT 1) AS seed
        LEFT JOIN public.finance_materialization_generations AS generation
          ON generation.tenant_id = p_tenant_id;
        SELECT count(*) INTO v_total
        FROM public.payments AS payment
        JOIN public.students AS student ON student.id = payment.student_id
        WHERE payment.tenant_id = p_tenant_id
          AND payment.status = 'completed'
          AND payment.deleted_at IS NULL
          AND COALESCE(payment.metadata->>'needs_review', 'false') <> 'true'
          AND (p_student_id IS NULL OR payment.student_id = p_student_id)
          AND (p_start_date IS NULL OR payment.payment_date >= p_start_date)
          AND (p_end_date IS NULL OR payment.payment_date <= p_end_date)
          AND (v_cutoff_id IS NULL OR payment.id <= v_cutoff_id)
          AND (p_organization_ids IS NULL OR
               student.organization_id = ANY(p_organization_ids));

        IF p_generation IS NOT NULL AND p_generation <> v_generation THEN
            RAISE EXCEPTION USING ERRCODE = '40001',
                MESSAGE = 'finance report generation changed';
        END IF;

        SELECT COALESCE(jsonb_agg(page.payload ORDER BY page.id), '[]'::jsonb)
        INTO v_rows
        FROM (
            SELECT payment.id, jsonb_build_object(
                'id', payment.id,
                'tenant_id', payment.tenant_id,
                'amount', payment.amount::numeric(15, 2)::text,
                'currency', payment.currency,
                'metadata', payment.metadata,
                'status', payment.status,
                'deleted_at', payment.deleted_at,
                'payment_date', payment.payment_date,
                'created_at', payment.created_at,
                'student', jsonb_build_object(
                    'first_name', student.first_name,
                    'last_name', student.last_name,
                    'tenant_id', student.tenant_id,
                    'organization_id', student.organization_id
                )
            ) AS payload
            FROM public.payments AS payment
            JOIN public.students AS student ON student.id = payment.student_id
            WHERE payment.tenant_id = p_tenant_id
              AND payment.status = 'completed'
              AND payment.deleted_at IS NULL
              AND COALESCE(payment.metadata->>'needs_review', 'false') <> 'true'
              AND (p_student_id IS NULL OR payment.student_id = p_student_id)
              AND (p_start_date IS NULL OR payment.payment_date >= p_start_date)
              AND (p_end_date IS NULL OR payment.payment_date <= p_end_date)
              AND (v_cutoff_id IS NULL OR payment.id <= v_cutoff_id)
              AND (p_after_id IS NULL OR payment.id > p_after_id)
              AND (
                  p_organization_ids IS NULL
                  OR student.organization_id = ANY(p_organization_ids)
              )
            ORDER BY payment.id LIMIT p_limit
        ) AS page;
        SELECT (row->>'id')::uuid INTO v_next_after_id
        FROM jsonb_array_elements(v_rows) AS row
        ORDER BY (row->>'id')::uuid DESC LIMIT 1;
        RETURN jsonb_build_object(
            'rows', v_rows,
            'generation', v_generation,
            'filter_identity', v_filter_identity,
            'cutoff_id', v_cutoff_id,
            'next_after_id', v_next_after_id,
            'has_more', v_next_after_id IS NOT NULL AND EXISTS (
                SELECT 1 FROM public.payments AS payment
                JOIN public.students AS student ON student.id = payment.student_id
                WHERE payment.tenant_id = p_tenant_id
                  AND payment.status = 'completed'
                  AND payment.deleted_at IS NULL
                  AND COALESCE(payment.metadata->>'needs_review', 'false') <> 'true'
                  AND (p_student_id IS NULL OR payment.student_id = p_student_id)
                  AND (p_start_date IS NULL OR payment.payment_date >= p_start_date)
                  AND (p_end_date IS NULL OR payment.payment_date <= p_end_date)
                  AND payment.id > v_next_after_id
                  AND payment.id <= v_cutoff_id
                  AND (p_organization_ids IS NULL OR
                       student.organization_id = ANY(p_organization_ids))
            ),
            'total', v_total
        );
    END IF;

    SELECT COALESCE(p_cutoff_id, invoice.id)
    INTO v_cutoff_id
    FROM public.invoices AS invoice
    JOIN public.students AS student ON student.id = invoice.student_id
    WHERE invoice.tenant_id = p_tenant_id
      AND invoice.status IN ('pending', 'partial', 'overdue', 'paid')
      AND invoice.deleted_at IS NULL
      AND (p_student_id IS NULL OR invoice.student_id = p_student_id)
      AND (p_start_date IS NULL OR invoice.issue_date >= p_start_date)
      AND (p_end_date IS NULL OR invoice.issue_date <= p_end_date)
      AND (p_organization_ids IS NULL OR
           student.organization_id = ANY(p_organization_ids))
    ORDER BY invoice.id DESC LIMIT 1;

    IF EXISTS (
        SELECT 1
        FROM public.invoices AS invoice
        JOIN public.students AS student ON student.id = invoice.student_id
        WHERE invoice.tenant_id = p_tenant_id
          AND invoice.status IN ('pending', 'partial', 'overdue', 'paid')
          AND invoice.deleted_at IS NULL
          AND (p_student_id IS NULL OR invoice.student_id = p_student_id)
          AND (p_start_date IS NULL OR invoice.issue_date >= p_start_date)
          AND (p_end_date IS NULL OR invoice.issue_date <= p_end_date)
          AND (v_cutoff_id IS NULL OR invoice.id <= v_cutoff_id)
          AND (p_organization_ids IS NULL OR
               student.organization_id = ANY(p_organization_ids))
          AND NOT public.finance_invoice_is_coherent(
              invoice.id,
              p_tenant_id
          )
    ) THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001',
            MESSAGE = 'financial summary cohort relation mismatch';
    END IF;

    SELECT COALESCE(generation.revision, 0)::text
    INTO v_generation
    FROM (SELECT 1) AS seed
    LEFT JOIN public.finance_materialization_generations AS generation
      ON generation.tenant_id = p_tenant_id;
    SELECT count(*) INTO v_total
    FROM public.invoices AS invoice
    JOIN public.students AS student ON student.id = invoice.student_id
    WHERE invoice.tenant_id = p_tenant_id
      AND invoice.status IN ('pending', 'partial', 'overdue', 'paid')
      AND invoice.deleted_at IS NULL
      AND (p_student_id IS NULL OR invoice.student_id = p_student_id)
      AND (p_start_date IS NULL OR invoice.issue_date >= p_start_date)
      AND (p_end_date IS NULL OR invoice.issue_date <= p_end_date)
      AND (v_cutoff_id IS NULL OR invoice.id <= v_cutoff_id)
      AND (p_organization_ids IS NULL OR
           student.organization_id = ANY(p_organization_ids));

    IF p_generation IS NOT NULL AND p_generation <> v_generation THEN
        RAISE EXCEPTION USING ERRCODE = '40001',
            MESSAGE = 'finance report generation changed';
    END IF;

    SELECT COALESCE(jsonb_agg(page.payload ORDER BY page.id), '[]'::jsonb)
    INTO v_rows
    FROM (
        SELECT invoice.id, jsonb_build_object(
            'id', invoice.id,
            'tenant_id', invoice.tenant_id,
            'student_id', invoice.student_id,
            'issue_date', invoice.issue_date,
            'status', invoice.status,
            'deleted_at', invoice.deleted_at,
            'total_amount', invoice.total_amount::numeric(15, 2)::text,
            'amount_paid', COALESCE(invoice.amount_paid, 0)::numeric(15, 2)::text,
            'currency', invoice.currency,
            'student', jsonb_build_object(
                'id', student.id,
                'organization_id', student.organization_id
            )
        ) AS payload
        FROM public.invoices AS invoice
        JOIN public.students AS student ON student.id = invoice.student_id
        WHERE invoice.tenant_id = p_tenant_id
          AND invoice.status IN ('pending', 'partial', 'overdue', 'paid')
          AND invoice.deleted_at IS NULL
          AND (p_student_id IS NULL OR invoice.student_id = p_student_id)
          AND (p_start_date IS NULL OR invoice.issue_date >= p_start_date)
          AND (p_end_date IS NULL OR invoice.issue_date <= p_end_date)
          AND (v_cutoff_id IS NULL OR invoice.id <= v_cutoff_id)
          AND (p_after_id IS NULL OR invoice.id > p_after_id)
          AND (p_organization_ids IS NULL OR
               student.organization_id = ANY(p_organization_ids))
        ORDER BY invoice.id LIMIT p_limit
    ) AS page;
    SELECT (row->>'id')::uuid INTO v_next_after_id
    FROM jsonb_array_elements(v_rows) AS row
    ORDER BY (row->>'id')::uuid DESC LIMIT 1;
    RETURN jsonb_build_object(
        'rows', v_rows,
        'generation', v_generation,
        'filter_identity', v_filter_identity,
        'cutoff_id', v_cutoff_id,
        'next_after_id', v_next_after_id,
        'has_more', v_next_after_id IS NOT NULL AND EXISTS (
            SELECT 1 FROM public.invoices AS invoice
            JOIN public.students AS student ON student.id = invoice.student_id
            WHERE invoice.tenant_id = p_tenant_id
              AND invoice.status IN ('pending', 'partial', 'overdue', 'paid')
              AND invoice.deleted_at IS NULL
              AND (p_student_id IS NULL OR invoice.student_id = p_student_id)
              AND (p_start_date IS NULL OR invoice.issue_date >= p_start_date)
              AND (p_end_date IS NULL OR invoice.issue_date <= p_end_date)
              AND invoice.id > v_next_after_id
              AND invoice.id <= v_cutoff_id
              AND (p_organization_ids IS NULL OR
                   student.organization_id = ANY(p_organization_ids))
        ),
        'total', v_total
    );
END;
$$;

-- Explicitly separate operational quarantine inspection from normal analytics.
-- The service-role caller must still apply its own operator/organization authz;
-- this bounded RPC merely guarantees the cash cannot disappear operationally.
CREATE OR REPLACE FUNCTION public.materialize_finance_quarantine_page(
    p_tenant_id uuid,
    p_after_id uuid,
    p_cutoff_id uuid,
    p_generation text,
    p_limit integer
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_generation text;
    v_cutoff_id uuid;
    v_rows jsonb;
    v_next_after_id uuid;
    v_total bigint;
BEGIN
    IF p_tenant_id IS NULL OR p_limit IS NULL OR
       p_limit < 1 OR p_limit > 100 OR
       (p_generation IS NOT NULL AND p_generation !~ '^[0-9]+$') THEN
        RAISE EXCEPTION USING ERRCODE = '22023',
            MESSAGE = 'quarantine page must be between 1 and 100 rows';
    END IF;
    IF (
        p_after_id IS NULL AND
        (p_cutoff_id IS NOT NULL OR p_generation IS NOT NULL)
    ) OR (
        p_after_id IS NOT NULL AND
        (p_cutoff_id IS NULL OR p_generation IS NULL)
    ) THEN
        RAISE EXCEPTION USING ERRCODE = '22023',
            MESSAGE = 'quarantine continuation requires an exact cursor, cutoff, and generation tuple';
    END IF;

    SELECT COALESCE(p_cutoff_id, payment.id)
    INTO v_cutoff_id
    FROM public.payments AS payment
    WHERE payment.tenant_id = p_tenant_id
      AND payment.status = 'completed'
      AND payment.deleted_at IS NULL
      AND payment.metadata->>'needs_review' = 'true'
      AND payment.metadata->>'quarantine_kind' = 'captured_cash'
    ORDER BY payment.id DESC LIMIT 1;

    SELECT COALESCE(generation.revision, 0)::text
    INTO v_generation
    FROM (SELECT 1) AS seed
    LEFT JOIN public.finance_materialization_generations AS generation
      ON generation.tenant_id = p_tenant_id;
    IF p_generation IS NOT NULL AND p_generation <> v_generation THEN
        RAISE EXCEPTION USING ERRCODE = '40001',
            MESSAGE = 'finance quarantine generation changed';
    END IF;

    SELECT count(*) INTO v_total
    FROM public.payments AS payment
    WHERE payment.tenant_id = p_tenant_id
      AND payment.status = 'completed'
      AND payment.deleted_at IS NULL
      AND payment.metadata->>'needs_review' = 'true'
      AND payment.metadata->>'quarantine_kind' = 'captured_cash'
      AND (v_cutoff_id IS NULL OR payment.id <= v_cutoff_id);

    SELECT COALESCE(jsonb_agg(page.payload ORDER BY page.id), '[]'::jsonb)
    INTO v_rows
    FROM (
        SELECT payment.id, jsonb_build_object(
            'id', payment.id,
            'tenant_id', payment.tenant_id,
            'student_id', payment.student_id,
            'organization_id', payment.organization_id,
            'amount', payment.amount::numeric(15, 2)::text,
            'currency', payment.currency,
            'payment_method', payment.payment_method,
            'payment_reference', payment.payment_reference,
            'status', payment.status,
            'needs_review', payment.metadata->'needs_review',
            'review_reason', payment.metadata->'review_reason',
            'original_invoice_id', payment.metadata->'original_invoice_id',
            'quarantined_at', payment.metadata->'quarantined_at'
        ) AS payload
        FROM public.payments AS payment
        WHERE payment.tenant_id = p_tenant_id
          AND payment.status = 'completed'
          AND payment.deleted_at IS NULL
          AND payment.metadata->>'needs_review' = 'true'
          AND payment.metadata->>'quarantine_kind' = 'captured_cash'
          AND (v_cutoff_id IS NULL OR payment.id <= v_cutoff_id)
          AND (p_after_id IS NULL OR payment.id > p_after_id)
        ORDER BY payment.id LIMIT p_limit
    ) AS page;
    SELECT (row->>'id')::uuid INTO v_next_after_id
    FROM jsonb_array_elements(v_rows) AS row
    ORDER BY (row->>'id')::uuid DESC LIMIT 1;

    RETURN jsonb_build_object(
        'rows', v_rows,
        'generation', v_generation,
        'cutoff_id', v_cutoff_id,
        'next_after_id', v_next_after_id,
        'has_more', v_next_after_id IS NOT NULL AND EXISTS (
            SELECT 1 FROM public.payments AS payment
            WHERE payment.tenant_id = p_tenant_id
              AND payment.status = 'completed'
              AND payment.deleted_at IS NULL
              AND payment.metadata->>'needs_review' = 'true'
              AND payment.metadata->>'quarantine_kind' = 'captured_cash'
              AND payment.id > v_next_after_id
              AND payment.id <= v_cutoff_id
        ),
        'total', v_total
    );
END;
$$;

REVOKE ALL ON FUNCTION public.credit_invoice_amount_paid(uuid, uuid, numeric)
    FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.bump_finance_materialization_generation()
    FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.lock_finance_tenant_writer(uuid)
    FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.finance_invoice_core_is_coherent(uuid, uuid)
    FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.finance_jsonb_exact_money(jsonb)
    FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.finance_jsonb_array(jsonb)
    FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.finance_jsonb_object(jsonb)
    FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.finance_stripe_effect_is_coherent(uuid, uuid)
    FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.finance_manual_refund_is_coherent(uuid, uuid)
    FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.finance_payment_net_amount(uuid, uuid)
    FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.finance_overpayment_credit_asset_is_coherent(
    uuid, uuid, uuid, numeric, numeric
) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.finance_overpayment_debits_are_coherent(uuid, uuid)
    FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.finance_overpayment_invoice_debit_amount(
    uuid, uuid, uuid
) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.finance_overpayment_credit_debit_amount(
    uuid, uuid, uuid
) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.finance_credit_note_is_coherent(uuid, uuid)
    FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.finance_invoice_constituents_match(uuid, uuid)
    FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.finance_payment_is_coherent(uuid, uuid)
    FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.finance_invoice_is_coherent(uuid, uuid)
    FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.lock_finance_payment_relations(uuid, uuid)
    FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.assert_finance_payment_coherent(
    uuid, uuid, boolean
) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.assert_finance_invoice_coherent(
    uuid, uuid, boolean
) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.reverse_captured_fee_allocations(
    uuid, uuid, timestamptz
) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.settle_mobile_money_fee_payment(
    uuid, uuid, jsonb, timestamptz
) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.materialize_finance_reminder_invoice(uuid, uuid)
    FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.materialize_finance_receipt_payment(uuid, uuid)
    FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.materialize_finance_reminder_invoice_page(
    uuid, date, uuid, uuid, text, integer
) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.materialize_finance_report_page(
    uuid, text, uuid[], uuid, date, date, uuid, uuid, text, integer, text
) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.materialize_finance_quarantine_page(
    uuid, uuid, uuid, text, integer
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.settle_mobile_money_fee_payment(
    uuid, uuid, jsonb, timestamptz
) TO service_role;
GRANT EXECUTE ON FUNCTION public.finance_invoice_constituents_match(uuid, uuid)
    TO service_role;
GRANT EXECUTE ON FUNCTION public.finance_payment_is_coherent(uuid, uuid)
    TO service_role;
GRANT EXECUTE ON FUNCTION public.finance_credit_note_is_coherent(uuid, uuid)
    TO service_role;
GRANT EXECUTE ON FUNCTION public.materialize_finance_reminder_invoice(uuid, uuid)
    TO service_role;
GRANT EXECUTE ON FUNCTION public.materialize_finance_receipt_payment(uuid, uuid)
    TO service_role;
GRANT EXECUTE ON FUNCTION public.materialize_finance_reminder_invoice_page(
    uuid, date, uuid, uuid, text, integer
) TO service_role;
GRANT EXECUTE ON FUNCTION public.materialize_finance_report_page(
    uuid, text, uuid[], uuid, date, date, uuid, uuid, text, integer, text
) TO service_role;
GRANT EXECUTE ON FUNCTION public.materialize_finance_quarantine_page(
    uuid, uuid, uuid, text, integer
) TO service_role;

COMMIT;
