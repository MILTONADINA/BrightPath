import { Prisma } from '@prisma/client';

/**
 * Net settled amount for a `payments p` row.
 *
 * Partial refunds deliberately leave the row completed and record cumulative
 * Stripe/manual reversals and active disputes in separate metadata fields. Keeping this expression
 * shared prevents tenant and platform analytics from disagreeing about the
 * same payment. Canonical writers store fixed-decimal JSON strings while older
 * rows used JSON numbers; the text guard accepts both without letting malformed metadata
 * turning a read-only report into a numeric-cast 500.
 */
export const NET_PAYMENT_AMOUNT_SQL = Prisma.sql`
  GREATEST(
    p.amount - LEAST(
      p.amount,
      CASE
        WHEN jsonb_typeof(p.metadata->'refunded_amount') IN ('number', 'string')
          AND btrim(p.metadata->>'refunded_amount') ~ '^[+]?(?:[0-9]+(?:\\.[0-9]*)?|\\.[0-9]+)$'
          THEN GREATEST((p.metadata->>'refunded_amount')::numeric, 0)
        ELSE 0
      END
      +
      CASE
        WHEN jsonb_typeof(p.metadata->'manual_refunded_amount') IN ('number', 'string')
          AND btrim(p.metadata->>'manual_refunded_amount') ~ '^[+]?(?:[0-9]+(?:\\.[0-9]*)?|\\.[0-9]+)$'
          THEN GREATEST((p.metadata->>'manual_refunded_amount')::numeric, 0)
        ELSE 0
      END
      +
      CASE
        WHEN jsonb_typeof(p.metadata->'stripe_disputed_amount') IN ('number', 'string')
          AND btrim(p.metadata->>'stripe_disputed_amount') ~ '^[+]?(?:[0-9]+(?:\\.[0-9]*)?|\\.[0-9]+)$'
          THEN GREATEST((p.metadata->>'stripe_disputed_amount')::numeric, 0)
        ELSE 0
      END
    ),
    0
  )
`;
