import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { paymentRelationMismatchSql } from './finance-organization-scope.helper';
import {
  exactJsonMoneyOrNull,
  exactJsonUuidOrNull,
  jsonbArrayOrEmpty,
} from './finance-jsonb-sql.helper';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import {
  appliedCorrectionsSql,
  assertInvoiceBalanceInvariant,
} from './invoice-balance-invariant.helper';
import {
  usageCounterBigInt,
  usageCounterNumber,
} from './usage-counter-value.helper';

const FINANCE_COHERENCE_MIGRATION =
  '20260826090000_finance_relation_coherence_materializations.sql';

type Tx = Prisma.TransactionClient;

type ReversalResult = {
  allocations: bigint | number;
  valid_allocations: bigint | number;
  allocation_invoices: bigint | number;
  owned_invoices: bigint | number;
  reversed_invoices: bigint | number;
  reversed_invoice_ids: string[];
  deleted_allocations: bigint | number;
  direct_targets: bigint | number;
  exact_direct_targets: bigint | number;
  metadata_targets: bigint | number;
  exact_metadata_targets: bigint | number;
  neutralized_metadata_targets: bigint | number;
  overpayment_targets: bigint | number;
  identity_duplicates: bigint | number;
};

/**
 * Remove this captured payment's durable allocation effects before unlinking it.
 * Any malformed constituent aborts the enclosing transaction instead of
 * publishing a false quarantine while an invoice remains credited.
 */
export async function reverseCapturedFeeAllocations(
  tx: Tx,
  args: {
    tenantId: string;
    paymentId: string;
    processedAt?: string;
  },
): Promise<number> {
  const refundedAmount = exactJsonMoneyOrNull(
    Prisma.sql`payment.metadata->'refunded_amount'`,
    Prisma.sql`payment.metadata->>'refunded_amount'`,
  );
  const disputedAmount = exactJsonMoneyOrNull(
    Prisma.sql`payment.metadata->'stripe_disputed_amount'`,
    Prisma.sql`payment.metadata->>'stripe_disputed_amount'`,
  );
  const manualRefundedAmount = exactJsonMoneyOrNull(
    Prisma.sql`payment.metadata->'manual_refunded_amount'`,
    Prisma.sql`payment.metadata->>'manual_refunded_amount'`,
  );
  const manualAllocationAmount = exactJsonMoneyOrNull(
    Prisma.sql`manual_entry.value->'amount'`,
    Prisma.sql`manual_entry.value->>'amount'`,
  );
  const manualAllocationInvoiceId = exactJsonUuidOrNull(
    Prisma.sql`manual_entry.value->'invoice_id'`,
    Prisma.sql`manual_entry.value->>'invoice_id'`,
  );
  const manualReversal = Prisma.sql`
    CASE
      WHEN NOT (
        COALESCE(payment.metadata, '{}'::jsonb) ?| ARRAY[
          'manual_refund_version', 'manual_refund_representation',
          'manual_refunded_amount', 'manual_refund_allocations'
        ]
      ) THEN 0::numeric
      WHEN payment.metadata->>'manual_refund_version' = 'v1'
        AND ${manualRefundedAmount} IS NOT NULL
        AND ${manualRefundedAmount} > 0
        AND ${manualRefundedAmount} <= payment.amount
        AND payment.metadata->>'manual_refund_representation' IN (
          'direct_v1', 'metadata_v1', 'table_v1'
        )
        AND jsonb_typeof(payment.metadata->'manual_refund_allocations') =
          'array'
        AND NOT EXISTS (
          SELECT 1
          FROM jsonb_array_elements(${jsonbArrayOrEmpty(
            Prisma.sql`payment.metadata->'manual_refund_allocations'`,
          )}) AS manual_entry(value)
          WHERE jsonb_typeof(manual_entry.value) <> 'object'
            OR ${manualAllocationAmount} IS NULL
            OR ${manualAllocationAmount} <= 0
        )
        AND (
          SELECT COALESCE(sum(${manualAllocationAmount}), 0)
          FROM jsonb_array_elements(${jsonbArrayOrEmpty(
            Prisma.sql`payment.metadata->'manual_refund_allocations'`,
          )}) AS manual_entry(value)
        ) = ${manualRefundedAmount}
      THEN ${manualRefundedAmount}
      ELSE NULL::numeric
    END
  `;
  const providerRefunded = Prisma.sql`
    CASE
      WHEN payment.payment_method = 'stripe'
        AND payment.metadata->>'stripe_financial_version' = 'v1'
      THEN ${refundedAmount}
      WHEN payment.payment_method = 'stripe'
        AND COALESCE(payment.metadata, '{}'::jsonb) ?| ARRAY[
          'stripe_financial_version', 'stripe_original_amount',
          'refunded_amount', 'stripe_disputed_amount',
          'stripe_financial_state'
        ]
      THEN NULL::numeric
      ELSE 0::numeric
    END
  `;
  const providerDisputed = Prisma.sql`
    CASE
      WHEN payment.payment_method = 'stripe'
        AND payment.metadata->>'stripe_financial_version' = 'v1'
      THEN ${disputedAmount}
      WHEN payment.payment_method = 'stripe'
        AND COALESCE(payment.metadata, '{}'::jsonb) ?| ARRAY[
          'stripe_financial_version', 'stripe_original_amount',
          'refunded_amount', 'stripe_disputed_amount',
          'stripe_financial_state'
        ]
      THEN NULL::numeric
      ELSE 0::numeric
    END
  `;
  const exactNetCredit = Prisma.sql`
    CASE
      WHEN ${manualReversal} IS NOT NULL
        AND ${providerRefunded} IS NOT NULL
        AND ${providerDisputed} IS NOT NULL
        AND ${manualReversal} + ${providerRefunded} + ${providerDisputed}
          <= payment.amount
      THEN payment.amount - ${manualReversal} -
        ${providerRefunded} - ${providerDisputed}
      ELSE NULL::numeric
    END
  `;
  const exactDirectNetCredit = Prisma.sql`
    CASE
      WHEN ${exactNetCredit} IS NOT NULL
        AND (
          ${manualReversal} = 0
          OR payment.metadata->>'manual_refund_representation' = 'direct_v1'
        )
        AND payment.amount > 0
        AND COALESCE(payment.currency, '') ~ '^[A-Z]{3}$'
        AND EXISTS (
          SELECT 1 FROM public.invoices AS direct_invoice
          WHERE direct_invoice.id = payment.invoice_id
            AND direct_invoice.tenant_id = ${args.tenantId}::uuid
            AND direct_invoice.currency = payment.currency
        )
      THEN ${exactNetCredit}
      ELSE NULL::numeric
    END
  `;
  const metadataInvoiceId = exactJsonUuidOrNull(
    Prisma.sql`entry.value->'invoice_id'`,
    Prisma.sql`entry.value->>'invoice_id'`,
  );
  const metadataAmount = exactJsonMoneyOrNull(
    Prisma.sql`entry.value->'amount'`,
    Prisma.sql`entry.value->>'amount'`,
  );
  const targetMetadataInvoiceId = exactJsonUuidOrNull(
    Prisma.sql`target_entry.value->'invoice_id'`,
    Prisma.sql`target_entry.value->>'invoice_id'`,
  );
  const targetMetadataAmount = exactJsonMoneyOrNull(
    Prisma.sql`target_entry.value->'amount'`,
    Prisma.sql`target_entry.value->>'amount'`,
  );
  const rows = await requireAppliedSchema(
    'Captured-cash constituent reversal',
    FINANCE_COHERENCE_MIGRATION,
    () =>
      tx.$queryRaw<ReversalResult[]>(Prisma.sql`
    WITH tenant_clock AS MATERIALIZED (
      SELECT (
        COALESCE(
          ${args.processedAt ?? null}::timestamptz,
          CURRENT_TIMESTAMP
        ) AT TIME ZONE COALESCE(
          (SELECT name FROM pg_timezone_names WHERE name = tenant.timezone),
          'UTC'
        )
      )::date AS local_date
      FROM public.tenants AS tenant
      WHERE tenant.id = ${args.tenantId}::uuid
    ),
    locked_target_payment AS MATERIALIZED (
      SELECT payment.id, payment.invoice_id, payment.amount, payment.currency,
             payment.status,
             payment.payment_method, payment.metadata
      FROM public.payments AS payment
      WHERE payment.id = ${args.paymentId}::uuid
        AND payment.tenant_id = ${args.tenantId}::uuid
        AND payment.deleted_at IS NULL
      FOR UPDATE OF payment
    ),
    locked_allocations AS MATERIALIZED (
      SELECT allocation.id, allocation.tenant_id, allocation.invoice_id,
             allocation.amount
      FROM public.payment_allocations AS allocation
      WHERE allocation.payment_id = ${args.paymentId}::uuid
      FOR UPDATE OF allocation
    ),
    valid_allocations AS MATERIALIZED (
      SELECT allocation.id, allocation.invoice_id, allocation.amount
      FROM locked_allocations AS allocation
      JOIN public.invoices AS invoice
        ON invoice.id = allocation.invoice_id
       AND invoice.tenant_id = ${args.tenantId}::uuid
      WHERE allocation.tenant_id = ${args.tenantId}::uuid
        AND allocation.amount > 0
    ),
    direct_target_effect AS MATERIALIZED (
      SELECT payment.invoice_id,
        CASE
          WHEN payment.status IN (
            'completed', 'paid', 'refunded', 'disputed'
          ) THEN ${exactDirectNetCredit}
          WHEN payment.status IN (
            'pending', 'failed', 'cancelled', 'verified',
            'rejected', 'flagged'
          ) AND ${exactDirectNetCredit} IS NOT NULL
          THEN 0::numeric
          ELSE NULL::numeric
        END AS amount
      FROM locked_target_payment AS payment
      WHERE payment.invoice_id IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM locked_allocations)
        AND NOT (
          jsonb_array_length(${jsonbArrayOrEmpty(
            Prisma.sql`payment.metadata->'invoice_allocations'`,
          )}) > 0
        )
    ),
    target_metadata_entries AS MATERIALIZED (
      SELECT payment.id AS payment_id,
             ${targetMetadataInvoiceId} AS invoice_id,
             ${targetMetadataAmount} AS amount,
             jsonb_typeof(target_entry.value) = 'object'
               AND (SELECT count(*) FROM jsonb_object_keys(
                 CASE WHEN jsonb_typeof(target_entry.value) = 'object'
                   THEN target_entry.value ELSE '{}'::jsonb END
               )) = 2
               AND ${targetMetadataInvoiceId} IS NOT NULL
               AND ${targetMetadataAmount} > 0 AS exact
      FROM locked_target_payment AS payment
      CROSS JOIN LATERAL jsonb_array_elements(${jsonbArrayOrEmpty(
        Prisma.sql`payment.metadata->'invoice_allocations'`,
      )}) AS target_entry(value)
    ),
    target_metadata_validation AS MATERIALIZED (
      SELECT payment.id,
        jsonb_typeof(payment.metadata->'invoice_allocations') = 'array'
          AND NOT EXISTS (SELECT 1 FROM locked_allocations)
          AND NOT (
            COALESCE(payment.metadata, '{}'::jsonb) ? 'overpayment_allocation'
          )
          AND ${manualReversal} = 0
          AND NOT (
            payment.payment_method = 'stripe'
            AND COALESCE(payment.metadata, '{}'::jsonb) ?|
              ARRAY['stripe_financial_version', 'refunded_amount',
                'stripe_disputed_amount', 'stripe_financial_state']
          )
          AND EXISTS (
            SELECT 1 FROM target_metadata_entries AS entry
            WHERE entry.payment_id = payment.id
          )
          AND NOT EXISTS (
            SELECT 1 FROM target_metadata_entries AS entry
            WHERE entry.payment_id = payment.id AND entry.exact IS NOT TRUE
          )
          AND NOT EXISTS (
            SELECT 1 FROM target_metadata_entries AS entry
            WHERE entry.payment_id = payment.id
            GROUP BY entry.invoice_id
            HAVING count(*) <> 1
          )
          AND (
            SELECT COALESCE(sum(entry.amount), 0)
            FROM target_metadata_entries AS entry
            WHERE entry.payment_id = payment.id
          ) = payment.amount AS exact
      FROM locked_target_payment AS payment
      WHERE COALESCE(payment.metadata, '{}'::jsonb) ? 'invoice_allocations'
    ),
    target_metadata_effect AS MATERIALIZED (
      SELECT entry.invoice_id, sum(entry.amount) AS amount
      FROM target_metadata_entries AS entry
      JOIN target_metadata_validation AS validation
        ON validation.id = entry.payment_id AND validation.exact IS TRUE
      WHERE entry.exact IS TRUE
      GROUP BY entry.invoice_id
    ),
    allocation_totals AS MATERIALIZED (
      SELECT effect.invoice_id, sum(effect.amount) AS amount
      FROM (
        SELECT allocation.invoice_id, allocation.amount
        FROM valid_allocations AS allocation
        UNION ALL
        SELECT direct.invoice_id, direct.amount
        FROM direct_target_effect AS direct
        WHERE direct.amount IS NOT NULL
        UNION ALL
        SELECT metadata.invoice_id, metadata.amount
        FROM target_metadata_effect AS metadata
      ) AS effect
      GROUP BY effect.invoice_id
    ),
    locked_invoice_allocations AS MATERIALIZED (
      SELECT allocation.id, allocation.payment_id, allocation.tenant_id,
             allocation.invoice_id, allocation.amount
      FROM public.payment_allocations AS allocation
      JOIN allocation_totals AS target ON target.invoice_id = allocation.invoice_id
      FOR UPDATE OF allocation
    ),
    locked_invoices AS MATERIALIZED (
      SELECT invoice.id, invoice.tenant_id, invoice.student_id,
             invoice.currency, invoice.amount_paid, invoice.total_amount,
             invoice.due_date
      FROM public.invoices AS invoice
      JOIN allocation_totals AS target ON target.invoice_id = invoice.id
      FOR UPDATE OF invoice
    ),
    locked_invoice_payments AS MATERIALIZED (
      SELECT payment.id, payment.invoice_id, payment.amount, payment.status,
             payment.payment_method, payment.metadata,
             ${exactNetCredit} AS expected_credit
      FROM public.payments AS payment
      WHERE payment.tenant_id = ${args.tenantId}::uuid
        AND payment.deleted_at IS NULL
        AND payment.status IN (
          'completed', 'paid', 'refunded', 'disputed'
        )
        AND (
          payment.invoice_id IN (SELECT invoice_id FROM allocation_totals)
          OR EXISTS (
            SELECT 1 FROM locked_invoice_allocations AS allocation
            WHERE allocation.payment_id = payment.id
          )
          OR EXISTS (
            SELECT 1
            FROM jsonb_array_elements(${jsonbArrayOrEmpty(
              Prisma.sql`payment.metadata->'invoice_allocations'`,
            )}) AS entry(value)
            WHERE entry.value->>'invoice_id' IN (
              SELECT invoice_id::text FROM allocation_totals
            )
          )
        )
      FOR UPDATE OF payment
    ),
    locked_credit_applications AS MATERIALIZED (
      SELECT application.id, application.credit_note_id,
             application.invoice_id, application.tenant_id,
             application.amount_applied
      FROM public.credit_note_applications AS application
      JOIN locked_invoices AS invoice ON invoice.id = application.invoice_id
      FOR UPDATE OF application
    ),
    locked_credit_notes AS MATERIALIZED (
      SELECT note.id, note.tenant_id, note.student_id, note.currency,
             note.amount, note.deleted_at
      FROM public.credit_notes AS note
      WHERE EXISTS (
        SELECT 1 FROM locked_credit_applications AS application
        WHERE application.credit_note_id = note.id
      )
      FOR UPDATE OF note
    ),
    metadata_entries AS MATERIALIZED (
      SELECT payment.id AS payment_id,
             ${metadataInvoiceId} AS invoice_id,
             ${metadataAmount} AS amount,
             jsonb_typeof(entry.value) = 'object'
               AND (SELECT count(*) FROM jsonb_object_keys(
                 CASE WHEN jsonb_typeof(entry.value) = 'object'
                   THEN entry.value ELSE '{}'::jsonb END
               )) = 2
               AND ${metadataInvoiceId} IS NOT NULL
               AND ${metadataAmount} > 0 AS exact
      FROM locked_invoice_payments AS payment
      CROSS JOIN LATERAL jsonb_array_elements(${jsonbArrayOrEmpty(
        Prisma.sql`payment.metadata->'invoice_allocations'`,
      )}) AS entry(value)
    ),
    manual_metadata_entries AS MATERIALIZED (
      SELECT payment.id AS payment_id,
             ${manualAllocationInvoiceId} AS invoice_id,
             ${manualAllocationAmount} AS amount,
             jsonb_typeof(manual_entry.value) = 'object'
               AND (SELECT count(*) FROM jsonb_object_keys(
                 CASE WHEN jsonb_typeof(manual_entry.value) = 'object'
                   THEN manual_entry.value ELSE '{}'::jsonb END
               )) = 2
               AND ${manualAllocationInvoiceId} IS NOT NULL
               AND ${manualAllocationAmount} > 0 AS exact
      FROM locked_invoice_payments AS payment
      CROSS JOIN LATERAL jsonb_array_elements(${jsonbArrayOrEmpty(
        Prisma.sql`payment.metadata->'manual_refund_allocations'`,
      )}) AS manual_entry(value)
      WHERE payment.metadata->>'manual_refund_version' = 'v1'
        AND payment.metadata->>'manual_refund_representation' = 'metadata_v1'
    ),
    metadata_gross_effects AS MATERIALIZED (
      SELECT entry.payment_id, entry.invoice_id, sum(entry.amount) AS amount
      FROM metadata_entries AS entry
      WHERE entry.exact IS TRUE
        AND entry.invoice_id IN (
          SELECT invoice_id FROM allocation_totals
        )
        AND NOT EXISTS (
          SELECT 1 FROM locked_invoice_allocations AS allocation
          WHERE allocation.payment_id = entry.payment_id
        )
      GROUP BY entry.payment_id, entry.invoice_id
    ),
    metadata_payment_cardinality AS MATERIALIZED (
      SELECT gross.payment_id, count(*) AS invoice_count
      FROM metadata_gross_effects AS gross
      GROUP BY gross.payment_id
    ),
    metadata_effects AS MATERIALIZED (
      SELECT gross.invoice_id,
             sum(
               gross.amount - COALESCE(manual.amount, 0) -
               ${providerRefunded} - ${providerDisputed}
             ) AS amount
      FROM metadata_gross_effects AS gross
      JOIN locked_invoice_payments AS payment
        ON payment.id = gross.payment_id
      JOIN metadata_payment_cardinality AS cardinality
        ON cardinality.payment_id = gross.payment_id
      LEFT JOIN manual_metadata_entries AS manual
        ON manual.payment_id = gross.payment_id
       AND manual.invoice_id = gross.invoice_id
       AND manual.exact IS TRUE
      WHERE ${providerRefunded} IS NOT NULL
        AND ${providerDisputed} IS NOT NULL
        AND (
          ${providerRefunded} + ${providerDisputed} = 0
          OR cardinality.invoice_count = 1
        )
        AND gross.amount >= COALESCE(manual.amount, 0) +
          ${providerRefunded} + ${providerDisputed}
      GROUP BY gross.invoice_id
    ),
    invoice_allocation_ownership AS MATERIALIZED (
      SELECT target.invoice_id
      FROM allocation_totals AS target
      JOIN locked_invoices AS invoice ON invoice.id = target.invoice_id
      LEFT JOIN LATERAL (
        SELECT COALESCE(sum(allocation.amount), 0) AS amount,
               COALESCE(bool_and(
                 allocation.tenant_id = ${args.tenantId}::uuid
                 AND allocation.amount > 0
               ), TRUE) AS exact
        FROM locked_invoice_allocations AS allocation
        WHERE allocation.invoice_id = target.invoice_id
      ) AS allocated ON TRUE
      LEFT JOIN LATERAL (
        SELECT COALESCE(sum(payment.expected_credit), 0) AS amount
        FROM locked_invoice_payments AS payment
        WHERE payment.invoice_id = target.invoice_id
          AND NOT EXISTS (
            SELECT 1 FROM locked_invoice_allocations AS allocation
            WHERE allocation.payment_id = payment.id
          )
          AND NOT (
            jsonb_array_length(${jsonbArrayOrEmpty(
              Prisma.sql`payment.metadata->'invoice_allocations'`,
            )}) > 0
          )
      ) AS direct ON TRUE
      LEFT JOIN metadata_effects AS metadata
        ON metadata.invoice_id = target.invoice_id
      LEFT JOIN LATERAL (
        SELECT COALESCE(sum(application.amount_applied), 0) AS amount,
               bool_and(
                 application.tenant_id = ${args.tenantId}::uuid
                 AND application.invoice_id = invoice.id
                 AND application.amount_applied > 0
                 AND note.id IS NOT NULL
                 AND note.tenant_id = ${args.tenantId}::uuid
                 AND note.student_id = invoice.student_id
                 AND note.currency = invoice.currency
                 AND note.deleted_at IS NULL
                 AND note.amount > 0
                 AND application.amount_applied <= note.amount
                 AND public.finance_credit_note_is_coherent(
                   note.id,
                   ${args.tenantId}::uuid
                 )
               ) AS exact
        FROM locked_credit_applications AS application
        LEFT JOIN locked_credit_notes AS note
          ON note.id = application.credit_note_id
        WHERE application.invoice_id = target.invoice_id
      ) AS credited ON TRUE
      WHERE invoice.tenant_id = ${args.tenantId}::uuid
        AND allocated.exact IS TRUE
        AND COALESCE(credited.exact, TRUE) IS TRUE
        AND NOT EXISTS (
          SELECT 1 FROM locked_invoice_allocations AS allocation
          WHERE allocation.invoice_id = target.invoice_id
            AND NOT EXISTS (
              SELECT 1 FROM locked_invoice_payments AS payment
              WHERE payment.id = allocation.payment_id
            )
        )
        AND NOT EXISTS (
          SELECT 1 FROM locked_invoice_payments AS payment
          WHERE payment.expected_credit IS NULL
            OR (
              COALESCE(payment.metadata, '{}'::jsonb) ? 'invoice_allocations'
              AND (
                jsonb_typeof(payment.metadata->'invoice_allocations') <> 'array'
                OR EXISTS (
                  SELECT 1 FROM metadata_entries AS entry
                  WHERE entry.payment_id = payment.id
                    AND entry.exact IS NOT TRUE
                )
                OR EXISTS (
                  SELECT 1 FROM manual_metadata_entries AS manual
                  WHERE manual.payment_id = payment.id
                    AND manual.exact IS NOT TRUE
                )
                OR (
                  EXISTS (
                    SELECT 1 FROM locked_invoice_allocations AS allocation
                    WHERE allocation.payment_id = payment.id
                  )
                  AND jsonb_array_length(${jsonbArrayOrEmpty(
                    Prisma.sql`payment.metadata->'invoice_allocations'`,
                  )}) > 0
                )
              )
            )
        )
        AND NOT EXISTS (
          SELECT 1 FROM locked_invoice_payments AS payment
          WHERE payment.id <> ${args.paymentId}::uuid
            AND ${paymentRelationMismatchSql(
              Prisma.sql`payment.id`,
              args.tenantId,
            )}
        )
        AND COALESCE(invoice.amount_paid, 0) =
          allocated.amount + direct.amount + COALESCE(metadata.amount, 0) +
            credited.amount
    ),
    reversed AS (
      UPDATE public.invoices AS invoice
      SET amount_paid = COALESCE(invoice.amount_paid, 0) - totals.amount,
          balance = invoice.total_amount - ${appliedCorrectionsSql('invoice')} -
            (COALESCE(invoice.amount_paid, 0) - totals.amount),
          status = CASE
            WHEN COALESCE(invoice.amount_paid, 0) - totals.amount <= 0
              THEN CASE WHEN invoice.due_date < clock.local_date
                THEN 'overdue' ELSE 'pending' END
            WHEN COALESCE(invoice.amount_paid, 0) - totals.amount >=
              invoice.total_amount THEN 'paid'
            ELSE 'partial'
          END,
          updated_at = COALESCE(
            ${args.processedAt ?? null}::timestamptz,
            CURRENT_TIMESTAMP
          )
      FROM allocation_totals AS totals
      JOIN invoice_allocation_ownership AS ownership
        ON ownership.invoice_id = totals.invoice_id
      CROSS JOIN tenant_clock AS clock
      WHERE invoice.id = totals.invoice_id
        AND invoice.tenant_id = ${args.tenantId}::uuid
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
    neutralized_target_metadata AS (
      UPDATE public.payments AS payment
      SET metadata = COALESCE(payment.metadata, '{}'::jsonb) -
          'invoice_allocations'
      FROM target_metadata_validation AS validation
      WHERE payment.id = validation.id
        AND validation.exact IS TRUE
        AND NOT EXISTS (
          SELECT 1 FROM target_metadata_effect AS target
          WHERE NOT EXISTS (
            SELECT 1 FROM reversed
            WHERE reversed.id = target.invoice_id
          )
        )
      RETURNING payment.id
    )
    SELECT
      (SELECT count(*) FROM locked_allocations) AS allocations,
      (SELECT count(*) FROM valid_allocations) AS valid_allocations,
      (SELECT count(*) FROM allocation_totals) AS allocation_invoices,
      (SELECT count(*) FROM invoice_allocation_ownership) AS owned_invoices,
      (SELECT count(*) FROM reversed) AS reversed_invoices,
      (SELECT COALESCE(array_agg(reversed.id), ARRAY[]::uuid[]) FROM reversed)
        AS reversed_invoice_ids,
      (SELECT count(*) FROM deleted) AS deleted_allocations,
      (SELECT count(*) FROM direct_target_effect) AS direct_targets,
      (SELECT count(*) FROM direct_target_effect WHERE amount IS NOT NULL)
        AS exact_direct_targets,
      (SELECT count(*) FROM target_metadata_validation) AS metadata_targets,
      (SELECT count(*) FROM target_metadata_validation WHERE exact IS TRUE)
        AS exact_metadata_targets,
      (SELECT count(*) FROM neutralized_target_metadata)
        AS neutralized_metadata_targets,
      (SELECT count(*) FROM locked_target_payment AS payment
        WHERE COALESCE(payment.metadata, '{}'::jsonb) ?
          'overpayment_allocation') AS overpayment_targets,
      (
        (SELECT count(*) - count(DISTINCT id) FROM locked_allocations) +
        (SELECT count(*) - count(DISTINCT id) FROM locked_invoices) +
        (SELECT count(*) - count(DISTINCT id) FROM locked_invoice_payments) +
        (SELECT count(*) - count(DISTINCT id)
          FROM locked_credit_applications) +
        (SELECT count(*) - count(DISTINCT id) FROM locked_credit_notes) +
        (SELECT count(*) FROM (
          SELECT entry.payment_id, entry.invoice_id
          FROM metadata_entries AS entry
          GROUP BY entry.payment_id, entry.invoice_id
          HAVING count(*) <> 1
        ) AS duplicate_metadata_identity) +
        (SELECT count(*) FROM (
          SELECT manual.payment_id, manual.invoice_id
          FROM manual_metadata_entries AS manual
          GROUP BY manual.payment_id, manual.invoice_id
          HAVING count(*) <> 1
        ) AS duplicate_manual_identity)
      ) AS identity_duplicates
  `),
  );
  const result = rows[0];
  const count = (field: keyof ReversalResult): bigint | null => {
    try {
      return usageCounterBigInt(result?.[field]);
    } catch {
      return null;
    }
  };
  const fields: ReadonlyArray<keyof ReversalResult> = [
    'allocations',
    'valid_allocations',
    'allocation_invoices',
    'owned_invoices',
    'reversed_invoices',
    'deleted_allocations',
    'direct_targets',
    'exact_direct_targets',
    'metadata_targets',
    'exact_metadata_targets',
    'neutralized_metadata_targets',
    'overpayment_targets',
    'identity_duplicates',
  ];
  const counts = {} as Record<keyof ReversalResult, bigint>;
  for (const field of fields) {
    const exact = count(field);
    if (exact === null) {
      throw new ConflictException(
        'Captured fee allocation reversal was not exact',
      );
    }
    counts[field] = exact;
  }
  const allocations = counts.allocations;
  if (
    counts.direct_targets !== counts.exact_direct_targets ||
    counts.metadata_targets !== counts.exact_metadata_targets ||
    counts.metadata_targets !== counts.neutralized_metadata_targets ||
    counts.overpayment_targets !== 0n ||
    counts.identity_duplicates !== 0n ||
    allocations !== counts.valid_allocations ||
    counts.allocation_invoices !== counts.owned_invoices ||
    counts.allocation_invoices !== counts.reversed_invoices ||
    !Array.isArray(result?.reversed_invoice_ids) ||
    result.reversed_invoice_ids.length !== Number(counts.reversed_invoices) ||
    allocations !== counts.deleted_allocations
  ) {
    throw new ConflictException(
      'Captured fee allocation reversal was not exact',
    );
  }
  // BP-FINANCE-BALANCE-INVARIANT-001: every invoice this statement moved must
  // still satisfy stored balance == derived, in the same transaction.
  for (const invoiceId of result.reversed_invoice_ids) {
    await assertInvoiceBalanceInvariant(tx, args.tenantId, invoiceId);
  }
  try {
    return usageCounterNumber(allocations);
  } catch {
    throw new ConflictException(
      'Captured fee allocation reversal count exceeded the safe response range',
    );
  }
}
