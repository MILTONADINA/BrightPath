import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { paymentOrganizationWhere } from './finance-organization-scope.helper';
import { readFinanceCohortSnapshot } from './finance-relation-integrity-preflight.helper';

/** Fetch bounded, tenant-scoped reconciliation history for the service facade. */
export function fetchReconciliationHistory(
  prisma: PrismaService,
  tenantId: string,
  limit: number,
  actorScope?: ActorOrganizationScope,
) {
  if (!tenantId) return [];
  return readFinanceCohortSnapshot(
    prisma,
    {
      tenantId,
      context: 'Reconciliation history',
      actorScope,
      paymentFilter: Prisma.sql`
        AND integrity_base_payment.status = 'completed'
        AND integrity_base_payment.invoice_id IS NOT NULL
      `,
    },
    (tx) =>
      tx.payments.findMany({
        where: {
          tenant_id: tenantId,
          status: 'completed',
          deleted_at: null,
          invoices: { isNot: null },
          ...paymentOrganizationWhere(actorScope, tenantId),
        },
        take: Math.min(Math.max(Number(limit) || 10, 1), 100), // justified: bounded history-row count, never money.
        orderBy: { updated_at: 'desc' },
        include: {
          invoices: true,
          students: { select: { first_name: true, last_name: true } },
        },
      }),
  );
}
