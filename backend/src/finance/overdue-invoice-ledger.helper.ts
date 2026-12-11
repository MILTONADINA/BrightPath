import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { sameCurrencySql } from './finance-analytics-scope.helper';
import {
  invoiceOrganizationWhere,
  invoiceOrganizationSql,
} from './finance-organization-scope.helper';
import {
  invoiceNetAllocationSql,
  invoiceLedgerStatusSql,
} from './invoice-ledger-projection.helper';
import { readFinanceCohortSnapshot } from './finance-relation-integrity-preflight.helper';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
import { sameCurrencyWhere } from './reconciliation-currency';

/** Read the complete overdue ledger only after proving its base invoice cohort. */
export function readOverdueInvoiceLedger(
  prisma: PrismaService,
  tenantId: string,
  currency: string,
  startOfToday: Date,
  actorScope?: ActorOrganizationScope,
) {
  const where = {
    tenant_id: tenantId,
    deleted_at: null,
    status: { in: OUTSTANDING_INVOICE_STATUSES },
    due_date: { lt: startOfToday },
    ...invoiceOrganizationWhere(actorScope, tenantId),
    ...sameCurrencyWhere(currency),
  };
  return readFinanceCohortSnapshot(
    prisma,
    {
      tenantId,
      context: 'Overdue-fees dashboard',
      actorScope,
      invoiceFilter: Prisma.sql`
        AND integrity_base_invoice.status IN (${Prisma.join(
          OUTSTANDING_INVOICE_STATUSES,
        )})
        AND integrity_base_invoice.due_date < ${startOfToday}
        ${sameCurrencySql('integrity_base_invoice', currency)}
      `,
    },
    async (tx) => {
      const [aggregate, count] = await Promise.all([
        tx.invoices.aggregate({
          where,
          _sum: { total_amount: true, amount_paid: true },
        }),
        tx.invoices.count({ where }),
      ]);
      const deltas = await tx.$queryRaw<
        Array<{ paid_delta: Prisma.Decimal; settled_count: number }>
      >(Prisma.sql`
        SELECT COALESCE(SUM(${invoiceNetAllocationSql(Prisma.sql`i`)}), 0) AS paid_delta,
          COUNT(*) FILTER (WHERE ${invoiceLedgerStatusSql(Prisma.sql`i`)} = 'paid')::int AS settled_count
        FROM invoices i
        WHERE i.tenant_id = ${tenantId}::uuid AND i.deleted_at IS NULL
          AND i.status IN (${Prisma.join(OUTSTANDING_INVOICE_STATUSES)})
          AND i.due_date < ${startOfToday}
          ${sameCurrencySql('i', currency)} ${invoiceOrganizationSql(actorScope, tenantId)}
      `);
      return [
        {
          _sum: {
            ...aggregate._sum,
            amount_paid: new Prisma.Decimal(
              aggregate._sum.amount_paid ?? 0,
            ).plus(deltas[0]?.paid_delta ?? 0),
          },
        },
        count - (deltas[0]?.settled_count ?? 0),
      ] as const;
    },
  );
}
