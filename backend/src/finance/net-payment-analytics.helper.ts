import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NET_PAYMENT_AMOUNT_SQL } from './net-payment-amount-sql.helper';
import { sameCurrencySql } from './finance-analytics-scope.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  invoiceOrganizationSql,
  paymentOrganizationSql,
} from './finance-organization-scope.helper';
import {
  fixedMoneyFromMinorUnits,
  minorUnitsFromMoney,
} from './exact-decimal.helper';
import {
  NET_PAYMENT_ALLOCATION_AMOUNT_SQL,
  PAYMENT_INVOICE_ALLOCATION_JOIN_SQL,
} from './payment-allocation-analytics-sql.helper';
import { readFinanceCohortSnapshot } from './finance-relation-integrity-preflight.helper';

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

type FinanceQueryClient = PrismaService | Prisma.TransactionClient;

function exactNetPaymentDecimal(value: unknown): Prisma.Decimal {
  if (value === null || value === undefined) return new Prisma.Decimal(0);
  const minor = minorUnitsFromMoney(value);
  if (minor === null || minor < 0n) {
    throw new Error('Net payment aggregate contains malformed stored money');
  }
  return new Prisma.Decimal(fixedMoneyFromMinorUnits(minor));
}

/** Strict fixed-decimal projection shared by legacy analytics consumers. */
export function exactNetPaymentAmountString(value: unknown): string {
  return exactNetPaymentDecimal(value).toFixed(2);
}

const usesInvoiceCohort = (args: NetPaymentFilters): boolean =>
  Boolean(
    args.invoiceCohort || args.invoiceIssueDateGte || args.invoiceIssueDateLte,
  );

function invoiceJoin(args: NetPaymentFilters): Prisma.Sql {
  return usesInvoiceCohort(args)
    ? PAYMENT_INVOICE_ALLOCATION_JOIN_SQL
    : Prisma.empty;
}

const amountSql = (args: NetPaymentFilters): Prisma.Sql =>
  usesInvoiceCohort(args)
    ? NET_PAYMENT_ALLOCATION_AMOUNT_SQL
    : NET_PAYMENT_AMOUNT_SQL;

function filters(args: NetPaymentFilters) {
  return Prisma.sql`
    p.tenant_id = ${args.tenantId}::uuid
    AND p.status = 'completed'
    AND p.deleted_at IS NULL
    ${args.currency ? sameCurrencySql('p', args.currency) : Prisma.empty}
    ${usesInvoiceCohort(args) ? Prisma.empty : paymentOrganizationSql(args.actorScope, args.tenantId)}
    ${args.studentId ? Prisma.sql`AND p.student_id = ${args.studentId}::uuid` : Prisma.empty}
    ${args.paymentDateGte ? Prisma.sql`AND p.payment_date >= ${args.paymentDateGte}` : Prisma.empty}
    ${args.paymentDateLt ? Prisma.sql`AND p.payment_date < ${args.paymentDateLt}` : Prisma.empty}
    ${args.paymentDateLte ? Prisma.sql`AND p.payment_date <= ${args.paymentDateLte}` : Prisma.empty}
    ${args.createdAtGte ? Prisma.sql`AND p.created_at >= ${args.createdAtGte}` : Prisma.empty}
    ${args.createdAtLte ? Prisma.sql`AND p.created_at <= ${args.createdAtLte}` : Prisma.empty}
    ${usesInvoiceCohort(args) ? Prisma.sql`AND i.deleted_at IS NULL` : Prisma.empty}
    ${usesInvoiceCohort(args) && args.currency ? sameCurrencySql('i', args.currency) : Prisma.empty}
    ${usesInvoiceCohort(args) ? invoiceOrganizationSql(args.actorScope, args.tenantId) : Prisma.empty}
    ${args.invoiceIssueDateGte ? Prisma.sql`AND i.issue_date >= ${args.invoiceIssueDateGte}` : Prisma.empty}
    ${args.invoiceIssueDateLte ? Prisma.sql`AND i.issue_date <= ${args.invoiceIssueDateLte}` : Prisma.empty}
  `;
}

function paymentIntegrityFilter(
  args: NetPaymentFilters,
): Prisma.Sql | undefined {
  // Invoice-cohort queries are guarded from the invoice base side. The strong
  // invoice proof walks every direct/metadata/table allocation payment that can
  // contribute to that exact invoice cohort. A tenant-wide payment preflight
  // here would let poison attached only to an invoice outside the requested
  // issue-date/school cohort block an otherwise unrelated report.
  if (usesInvoiceCohort(args)) return undefined;
  return Prisma.sql`
    AND integrity_base_payment.status = 'completed'
    ${args.currency ? sameCurrencySql('integrity_base_payment', args.currency) : Prisma.empty}
    ${args.studentId ? Prisma.sql`AND integrity_base_payment.student_id = ${args.studentId}::uuid` : Prisma.empty}
    ${args.paymentDateGte ? Prisma.sql`AND integrity_base_payment.payment_date >= ${args.paymentDateGte}` : Prisma.empty}
    ${args.paymentDateLt ? Prisma.sql`AND integrity_base_payment.payment_date < ${args.paymentDateLt}` : Prisma.empty}
    ${args.paymentDateLte ? Prisma.sql`AND integrity_base_payment.payment_date <= ${args.paymentDateLte}` : Prisma.empty}
    ${args.createdAtGte ? Prisma.sql`AND integrity_base_payment.created_at >= ${args.createdAtGte}` : Prisma.empty}
    ${args.createdAtLte ? Prisma.sql`AND integrity_base_payment.created_at <= ${args.createdAtLte}` : Prisma.empty}
  `;
}

function invoiceIntegrityFilter(
  args: NetPaymentFilters,
): Prisma.Sql | undefined {
  if (!usesInvoiceCohort(args)) return undefined;
  return Prisma.sql`
    ${args.currency ? sameCurrencySql('integrity_base_invoice', args.currency) : Prisma.empty}
    ${args.invoiceIssueDateGte ? Prisma.sql`AND integrity_base_invoice.issue_date >= ${args.invoiceIssueDateGte}` : Prisma.empty}
    ${args.invoiceIssueDateLte ? Prisma.sql`AND integrity_base_invoice.issue_date <= ${args.invoiceIssueDateLte}` : Prisma.empty}
  `;
}

export async function sumNetCompletedPaymentsExact(
  prisma: FinanceQueryClient,
  args: NetPaymentFilters,
): Promise<Prisma.Decimal> {
  const rows = await readFinanceCohortSnapshot(
    prisma,
    {
      tenantId: args.tenantId,
      context: 'Net payment analytics',
      actorScope: args.actorScope,
      invoiceFilter: invoiceIntegrityFilter(args),
      paymentFilter: paymentIntegrityFilter(args),
    },
    (tx) =>
      tx.$queryRaw<Array<{ amount: unknown }>>(Prisma.sql`
        SELECT COALESCE(SUM(${amountSql(args)}), 0) AS amount
        FROM payments p
        ${invoiceJoin(args)}
        WHERE ${filters(args)}
      `),
  );
  return exactNetPaymentDecimal(rows[0]?.amount);
}

export async function sumNetCompletedPayments(
  prisma: PrismaService,
  args: NetPaymentFilters,
): Promise<string> {
  return (await sumNetCompletedPaymentsExact(prisma, args)).toFixed(2);
}

export interface ExactNetPaymentByMethod {
  method: string | null;
  amount: Prisma.Decimal;
  count: number;
}

export async function netCompletedPaymentsByMethodExact(
  prisma: FinanceQueryClient,
  args: NetPaymentFilters,
): Promise<ExactNetPaymentByMethod[]> {
  const rows = await readFinanceCohortSnapshot(
    prisma,
    {
      tenantId: args.tenantId,
      context: 'Payment-method analytics',
      actorScope: args.actorScope,
      invoiceFilter: invoiceIntegrityFilter(args),
      paymentFilter: paymentIntegrityFilter(args),
    },
    (tx) =>
      tx.$queryRaw<
        Array<{ method: string | null; amount: unknown; count: number }>
      >(Prisma.sql`
        SELECT p.payment_method AS method,
               COALESCE(SUM(${amountSql(args)}), 0) AS amount,
               COUNT(DISTINCT p.id)::int AS count
        FROM payments p
        ${invoiceJoin(args)}
        WHERE ${filters(args)}
        GROUP BY p.payment_method
      `),
  );
  return rows.map((row) => ({
    method: row.method,
    amount: exactNetPaymentDecimal(row.amount),
    count: row.count,
  }));
}

/** Read-only API projection; conversion happens only after all arithmetic. */
export interface NetPaymentByMethod {
  method: string | null;
  amount: string;
  count: number;
}

export async function netCompletedPaymentsByMethod(
  prisma: FinanceQueryClient,
  args: NetPaymentFilters,
): Promise<NetPaymentByMethod[]> {
  const rows = await netCompletedPaymentsByMethodExact(prisma, args);
  return rows.map((row) => ({
    method: row.method,
    amount: row.amount.toFixed(2),
    count: row.count,
  }));
}
