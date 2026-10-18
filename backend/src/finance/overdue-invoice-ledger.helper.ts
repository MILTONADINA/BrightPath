import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { sameCurrencySql } from './finance-analytics-scope.helper';
import { invoiceOrganizationWhere } from './finance-organization-scope.helper';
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
    (tx) =>
      Promise.all([
        tx.invoices.aggregate({
          where,
          _sum: { total_amount: true, amount_paid: true },
        }),
        tx.invoices.count({ where }),
      ]),
  );
}
