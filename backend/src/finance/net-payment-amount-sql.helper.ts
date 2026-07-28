import { Prisma } from '@prisma/client';

/**
 * Net settled amount for a `payments p` row.
 *
 * Partial refunds deliberately leave the row completed and record cumulative
 * Stripe/manual reversals in separate metadata fields. Keeping this expression
 * shared prevents tenant and platform analytics from disagreeing about the
 * same payment. JSON-number gating also prevents malformed metadata from
 * turning a read-only report into a numeric-cast 500.
 */
export const NET_PAYMENT_AMOUNT_SQL = Prisma.sql`
  GREATEST(
    p.amount - LEAST(
      p.amount,
      CASE
        WHEN jsonb_typeof(p.metadata->'refunded_amount') = 'number'
          THEN GREATEST((p.metadata->>'refunded_amount')::numeric, 0)
        ELSE 0
      END
      +
      CASE
        WHEN jsonb_typeof(p.metadata->'manual_refunded_amount') = 'number'
          THEN GREATEST((p.metadata->>'manual_refunded_amount')::numeric, 0)
        ELSE 0
      END
    ),
    0
  )
`;
