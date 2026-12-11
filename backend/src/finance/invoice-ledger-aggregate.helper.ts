import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { organizationScopeSql } from './finance-organization-scope.helper';
import {
  invoiceLedgerStatusSql,
  invoiceNetAllocationSql,
  invoiceRecordedAndAllocatedPaidSql,
} from './invoice-ledger-projection.helper';
import type { LedgerGroup } from './report-currency.helper';
import { decimalFromUnknown } from './exact-decimal.helper';

/** Add only allocated settlement, never credit/waiver or unallocated cash. */
export async function invoiceLedgerPaidDelta(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
  tenantId: string,
  filter: Prisma.Sql,
  actorScope?: ActorOrganizationScope,
) {
  const rows = await tx.$queryRaw<Array<{ paid_delta: Prisma.Decimal }>>(
    Prisma.sql`
      SELECT COALESCE(SUM(${invoiceNetAllocationSql(Prisma.sql`i`)}), 0) AS paid_delta
      FROM invoices i
      WHERE i.tenant_id = ${tenantId}::uuid AND i.deleted_at IS NULL
        ${filter} ${organizationScopeSql(Prisma.sql`i.student_id`, actorScope)}
    `,
  );
  return new Prisma.Decimal(rows[0]?.paid_delta ?? 0);
}

/** Rebucket only ledger-affected rows in an otherwise complete legacy aggregate. */
export async function adjustInvoiceLedgerGroups(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
  tenantId: string,
  groups: readonly LedgerGroup[],
  filter: Prisma.Sql,
  actorScope?: ActorOrganizationScope,
): Promise<LedgerGroup[]> {
  const affected = await tx.$queryRaw<
    Array<{
      legacy_status: string;
      status: string;
      currency: string | null;
      total_amount: Prisma.Decimal;
      legacy_paid: Prisma.Decimal;
      paid: Prisma.Decimal;
      count: number;
    }>
  >(Prisma.sql`
    WITH projected AS (
    SELECT i.status AS legacy_status,
      ${invoiceLedgerStatusSql(Prisma.sql`i`)} AS status, i.currency,
      i.total_amount,
      COALESCE(i.amount_paid, 0) AS legacy_paid,
      ${invoiceRecordedAndAllocatedPaidSql(Prisma.sql`i`)} AS paid
    FROM invoices i
    WHERE i.tenant_id = ${tenantId}::uuid AND i.deleted_at IS NULL
      AND ${invoiceNetAllocationSql(Prisma.sql`i`)} <> 0
      ${filter} ${organizationScopeSql(Prisma.sql`i.student_id`, actorScope)}
    )
    SELECT legacy_status, status, currency, SUM(total_amount) AS total_amount,
      SUM(legacy_paid) AS legacy_paid, SUM(paid) AS paid, COUNT(*)::int AS count
    FROM projected GROUP BY legacy_status, status, currency
  `);
  const result = groups.map((g) => ({
    ...g,
    _sum: {
      total_amount: decimalFromUnknown(g._sum.total_amount),
      amount_paid: decimalFromUnknown(g._sum.amount_paid),
    },
    _count: { ...g._count },
  }));
  const bucket = (status: string | null, currency: string | null) => {
    let group = result.find(
      (g) => g.status === status && g.currency === currency,
    );
    if (!group) {
      group = {
        status,
        currency,
        _sum: {
          total_amount: new Prisma.Decimal(0),
          amount_paid: new Prisma.Decimal(0),
        },
        _count: { _all: 0 },
      };
      result.push(group);
    }
    return group;
  };
  for (const row of affected) {
    const old = bucket(row.legacy_status, row.currency);
    old._sum.total_amount = old._sum.total_amount.minus(row.total_amount);
    old._sum.amount_paid = old._sum.amount_paid.minus(row.legacy_paid);
    old._count._all -= row.count;
    const current = bucket(row.status, row.currency);
    current._sum.total_amount = current._sum.total_amount.plus(
      row.total_amount,
    );
    current._sum.amount_paid = current._sum.amount_paid.plus(row.paid);
    current._count._all += row.count;
  }
  return result.filter((g) => g._count._all > 0);
}
