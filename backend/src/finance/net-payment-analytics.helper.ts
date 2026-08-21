import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NET_PAYMENT_AMOUNT_SQL } from './net-payment-amount-sql.helper';
import { sameCurrencySql } from './finance-analytics-scope.helper';

type NetPaymentFilters = {
  tenantId: string;
  /**
   * ISO-4217 unit to narrow to. `payments.currency` is
   * `String? @default("KES")`, so a tenant that switched units holds rows in
   * two denominations; summing them yields a scalar in neither. Omitting this
   * keeps the historical cross-currency behaviour for callers that have not
   * been narrowed yet — every finance-dashboard caller passes it.
   */
  currency?: string;
  studentId?: string;
  paymentDateGte?: Date;
  /** Exclusive upper bound (month buckets). */
  paymentDateLt?: Date;
  /** Inclusive upper bound — payment_date is `@db.Date`, so a calendar day. */
  paymentDateLte?: Date;
  createdAtGte?: Date;
  createdAtLte?: Date;
};

function filters(args: NetPaymentFilters) {
  return Prisma.sql`
    p.tenant_id = ${args.tenantId}::uuid
    AND p.status = 'completed'
    AND p.deleted_at IS NULL
    ${args.currency ? sameCurrencySql('p', args.currency) : Prisma.empty}
    ${args.studentId ? Prisma.sql`AND p.student_id = ${args.studentId}::uuid` : Prisma.empty}
    ${args.paymentDateGte ? Prisma.sql`AND p.payment_date >= ${args.paymentDateGte}` : Prisma.empty}
    ${args.paymentDateLt ? Prisma.sql`AND p.payment_date < ${args.paymentDateLt}` : Prisma.empty}
    ${args.paymentDateLte ? Prisma.sql`AND p.payment_date <= ${args.paymentDateLte}` : Prisma.empty}
    ${args.createdAtGte ? Prisma.sql`AND p.created_at >= ${args.createdAtGte}` : Prisma.empty}
    ${args.createdAtLte ? Prisma.sql`AND p.created_at <= ${args.createdAtLte}` : Prisma.empty}
  `;
}

export async function sumNetCompletedPayments(
  prisma: PrismaService,
  args: NetPaymentFilters,
): Promise<number> {
  const rows = await prisma.$queryRaw<Array<{ amount: unknown }>>(Prisma.sql`
    SELECT COALESCE(SUM(${NET_PAYMENT_AMOUNT_SQL}), 0) AS amount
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
           COALESCE(SUM(${NET_PAYMENT_AMOUNT_SQL}), 0) AS amount,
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
