import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NET_PAYMENT_AMOUNT_SQL } from './net-payment-amount-sql.helper';
import { sameCurrencySql } from './finance-analytics-scope.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  invoiceOrganizationSql,
  paymentOrganizationSql,
} from './finance-organization-scope.helper';
import { decimalFromUnknown } from './exact-decimal.helper';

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
  /** Invoice-cohort bounds; when present the query joins the source invoice. */
  invoiceIssueDateGte?: Date;
  invoiceIssueDateLte?: Date;
  /** Join the source invoice even for an unbounded all-time cohort. */
  invoiceCohort?: boolean;
  actorScope?: ActorOrganizationScope;
};

const usesInvoiceCohort = (args: NetPaymentFilters): boolean =>
  Boolean(
    args.invoiceCohort || args.invoiceIssueDateGte || args.invoiceIssueDateLte,
  );

function invoiceJoin(args: NetPaymentFilters): Prisma.Sql {
  return usesInvoiceCohort(args)
    ? Prisma.sql`JOIN invoices i ON i.id = p.invoice_id AND i.tenant_id = p.tenant_id`
    : Prisma.empty;
}

function filters(args: NetPaymentFilters) {
  return Prisma.sql`
    p.tenant_id = ${args.tenantId}::uuid
    AND p.status = 'completed'
    AND p.deleted_at IS NULL
    ${args.currency ? sameCurrencySql('p', args.currency) : Prisma.empty}
    ${paymentOrganizationSql(args.actorScope)}
    ${args.studentId ? Prisma.sql`AND p.student_id = ${args.studentId}::uuid` : Prisma.empty}
    ${args.paymentDateGte ? Prisma.sql`AND p.payment_date >= ${args.paymentDateGte}` : Prisma.empty}
    ${args.paymentDateLt ? Prisma.sql`AND p.payment_date < ${args.paymentDateLt}` : Prisma.empty}
    ${args.paymentDateLte ? Prisma.sql`AND p.payment_date <= ${args.paymentDateLte}` : Prisma.empty}
    ${args.createdAtGte ? Prisma.sql`AND p.created_at >= ${args.createdAtGte}` : Prisma.empty}
    ${args.createdAtLte ? Prisma.sql`AND p.created_at <= ${args.createdAtLte}` : Prisma.empty}
    ${usesInvoiceCohort(args) ? Prisma.sql`AND i.deleted_at IS NULL` : Prisma.empty}
    ${usesInvoiceCohort(args) && args.currency ? sameCurrencySql('i', args.currency) : Prisma.empty}
    ${usesInvoiceCohort(args) ? invoiceOrganizationSql(args.actorScope) : Prisma.empty}
    ${args.invoiceIssueDateGte ? Prisma.sql`AND i.issue_date >= ${args.invoiceIssueDateGte}` : Prisma.empty}
    ${args.invoiceIssueDateLte ? Prisma.sql`AND i.issue_date <= ${args.invoiceIssueDateLte}` : Prisma.empty}
  `;
}

export async function sumNetCompletedPaymentsExact(
  prisma: PrismaService,
  args: NetPaymentFilters,
): Promise<Prisma.Decimal> {
  const rows = await prisma.$queryRaw<Array<{ amount: unknown }>>(Prisma.sql`
    SELECT COALESCE(SUM(${NET_PAYMENT_AMOUNT_SQL}), 0) AS amount
    FROM payments p
    ${invoiceJoin(args)}
    WHERE ${filters(args)}
  `);
  return decimalFromUnknown(rows[0]?.amount);
}

export async function sumNetCompletedPayments(
  prisma: PrismaService,
  args: NetPaymentFilters,
): Promise<number> {
  return (await sumNetCompletedPaymentsExact(prisma, args)).toNumber();
}

export interface ExactNetPaymentByMethod {
  method: string | null;
  amount: Prisma.Decimal;
  count: number;
}

export async function netCompletedPaymentsByMethodExact(
  prisma: PrismaService,
  args: NetPaymentFilters,
): Promise<ExactNetPaymentByMethod[]> {
  const rows = await prisma.$queryRaw<
    Array<{ method: string | null; amount: unknown; count: number }>
  >(Prisma.sql`
    SELECT p.payment_method AS method,
           COALESCE(SUM(${NET_PAYMENT_AMOUNT_SQL}), 0) AS amount,
           COUNT(*)::int AS count
    FROM payments p
    ${invoiceJoin(args)}
    WHERE ${filters(args)}
    GROUP BY p.payment_method
  `);
  return rows.map((row) => ({
    method: row.method,
    amount: decimalFromUnknown(row.amount),
    count: row.count,
  }));
}

/** Read-only API projection; conversion happens only after all arithmetic. */
export interface NetPaymentByMethod {
  method: string | null;
  amount: number; // justified: display-only, never persisted
  count: number;
}

export async function netCompletedPaymentsByMethod(
  prisma: PrismaService,
  args: NetPaymentFilters,
): Promise<NetPaymentByMethod[]> {
  const rows = await netCompletedPaymentsByMethodExact(prisma, args);
  return rows.map((row) => ({
    method: row.method,
    amount: row.amount.toNumber(),
    count: row.count,
  }));
}
