import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type NetPaymentFilters = {
  tenantId: string;
  studentId?: string;
  paymentDateGte?: Date;
  paymentDateLt?: Date;
  createdAtGte?: Date;
  createdAtLte?: Date;
};

/**
 * Net settled amount for one payment row. Stripe and manual partial refunds keep
 * the payment `completed` so later refunds can still find it, and persist the
 * cumulative reversal in metadata.refunded_amount (Stripe) or
 * metadata.manual_refunded_amount. Summing raw `amount` therefore reports
 * refunded cash as revenue. JSON-number gating prevents malformed user-supplied
 * metadata from causing a numeric-cast 500.
 */
const netAmount = Prisma.sql`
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

function filters(args: NetPaymentFilters) {
  return Prisma.sql`
    p.tenant_id = ${args.tenantId}::uuid
    AND p.status = 'completed'
    AND p.deleted_at IS NULL
    ${args.studentId ? Prisma.sql`AND p.student_id = ${args.studentId}::uuid` : Prisma.empty}
    ${args.paymentDateGte ? Prisma.sql`AND p.payment_date >= ${args.paymentDateGte}` : Prisma.empty}
    ${args.paymentDateLt ? Prisma.sql`AND p.payment_date < ${args.paymentDateLt}` : Prisma.empty}
    ${args.createdAtGte ? Prisma.sql`AND p.created_at >= ${args.createdAtGte}` : Prisma.empty}
    ${args.createdAtLte ? Prisma.sql`AND p.created_at <= ${args.createdAtLte}` : Prisma.empty}
  `;
}

export async function sumNetCompletedPayments(
  prisma: PrismaService,
  args: NetPaymentFilters,
): Promise<number> {
  const rows = await prisma.$queryRaw<Array<{ amount: unknown }>>(Prisma.sql`
    SELECT COALESCE(SUM(${netAmount}), 0) AS amount
    FROM payments p
    WHERE ${filters(args)}
  `);
  return Number(rows[0]?.amount ?? 0);
}

/** Read-only analytics projection; Decimal sums are Number()-ed for display. */
export interface NetPaymentByMethod {
  method: string | null;
  amount: number; // justified: display-only, never persisted
  count: number;
}

export async function netCompletedPaymentsByMethod(
  prisma: PrismaService,
  args: NetPaymentFilters,
): Promise<NetPaymentByMethod[]> {
  const rows = await prisma.$queryRaw<
    Array<{ method: string | null; amount: unknown; count: number }>
  >(Prisma.sql`
    SELECT p.payment_method AS method,
           COALESCE(SUM(${netAmount}), 0) AS amount,
           COUNT(*)::int AS count
    FROM payments p
    WHERE ${filters(args)}
    GROUP BY p.payment_method
  `);
  return rows.map((row) => ({
    method: row.method,
    amount: Number(row.amount ?? 0),
    count: row.count,
  }));
}
