import { Prisma } from '@prisma/client';
import { NET_PAYMENT_AMOUNT_SQL } from './net-payment-amount-sql.helper';
import {
  exactJsonMoneyOrNull,
  exactJsonUuidOrNull,
  jsonbArrayOrEmpty,
} from './finance-jsonb-sql.helper';

/**
 * Expand a payment into its canonical invoice allocations. Multi-match
 * reconciliation deliberately keeps only the first invoice in invoice_id;
 * metadata.invoice_allocations is the authoritative per-invoice relation.
 * Legacy single-invoice rows fall back to the scalar only when the canonical
 * key is absent. A present-but-malformed key fails closed instead of silently
 * attributing the whole payment to the first invoice.
 */
export const PAYMENT_INVOICE_ALLOCATION_JOIN_SQL = Prisma.sql`
  JOIN LATERAL (
    WITH raw_allocations AS (
      SELECT ${exactJsonUuidOrNull(
        Prisma.sql`allocation.value->'invoice_id'`,
        Prisma.sql`allocation.value->>'invoice_id'`,
      )} AS invoice_id,
             ${exactJsonMoneyOrNull(
               Prisma.sql`allocation.value->'amount'`,
               Prisma.sql`allocation.value->>'amount'`,
             )} AS amount
      FROM jsonb_array_elements(${jsonbArrayOrEmpty(
        Prisma.sql`p.metadata->'invoice_allocations'`,
      )}) AS allocation(value)
      WHERE jsonb_typeof(allocation.value) = 'object'
    ),
    allocations AS (
      SELECT raw.invoice_id::text AS invoice_id, raw.amount
      FROM raw_allocations AS raw
      WHERE raw.invoice_id IS NOT NULL AND raw.amount > 0

      UNION ALL

      SELECT p.invoice_id::text, p.amount
      WHERE p.invoice_id IS NOT NULL
        AND NOT (COALESCE(p.metadata, '{}'::jsonb) ? 'invoice_allocations')
    ),
    raw_manual_refunds AS (
      SELECT ${exactJsonUuidOrNull(
        Prisma.sql`refund.value->'invoice_id'`,
        Prisma.sql`refund.value->>'invoice_id'`,
      )} AS invoice_id,
             ${exactJsonMoneyOrNull(
               Prisma.sql`refund.value->'amount'`,
               Prisma.sql`refund.value->>'amount'`,
             )} AS amount
      FROM jsonb_array_elements(${jsonbArrayOrEmpty(
        Prisma.sql`p.metadata->'manual_refund_allocations'`,
      )}) AS refund(value)
      WHERE jsonb_typeof(refund.value) = 'object'
    ),
    manual_refunds AS (
      SELECT refund.invoice_id::text AS invoice_id,
             SUM(refund.amount) AS amount
      FROM raw_manual_refunds AS refund
      WHERE refund.invoice_id IS NOT NULL AND refund.amount > 0
      GROUP BY refund.invoice_id
    ),
    basis AS (
      SELECT allocations.invoice_id, allocations.amount,
             GREATEST(
               allocations.amount - LEAST(
                 allocations.amount,
                 COALESCE(manual_refunds.amount, 0)
               ),
               0
             ) AS remaining_amount
      FROM allocations
      LEFT JOIN manual_refunds USING (invoice_id)
    )
    SELECT basis.*,
           SUM(basis.remaining_amount) OVER () AS remaining_total
    FROM basis
  ) payment_allocation ON TRUE
  JOIN invoices i
    ON i.id::text = payment_allocation.invoice_id
   AND i.tenant_id = p.tenant_id
   AND i.student_id = p.student_id
`;

/**
 * Bind every refund/dispute reversal to the same invoice split. Canonical
 * manual-refund allocations first remove their exact invoice shares; provider
 * reversals (which have no per-invoice marker) are then distributed over the
 * remaining allocation capacity. The result sums back to the payment-wide
 * exact net without assigning all of it to the scalar link.
 */
export const NET_PAYMENT_ALLOCATION_AMOUNT_SQL = Prisma.sql`
  CASE
    WHEN payment_allocation.remaining_total > 0 THEN
      payment_allocation.remaining_amount
        * (${NET_PAYMENT_AMOUNT_SQL})
        / payment_allocation.remaining_total
    ELSE 0
  END
`;
