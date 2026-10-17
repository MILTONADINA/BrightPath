import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { readCompleteSet } from '../common/complete-read.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { paymentOrganizationWhere } from './finance-organization-scope.helper';
import { readFinanceCohortSnapshot } from './finance-relation-integrity-preflight.helper';

const AUTO_MATCH_PAGE_SIZE = 500;
const AUTO_MATCH_CEILING = 100_000;

/**
 * Freeze the complete auto-match cohort before any reconciliation writes begin.
 * The base-row poison check and the relation-scoped keyset walk deliberately
 * share one repeatable-read snapshot, so a corrupt relation cannot disappear
 * from either the denominator or a later page.
 */
export function loadAutoMatchPaymentIds(
  prisma: PrismaService,
  tenantId: string,
  actorScope?: ActorOrganizationScope,
): Promise<Array<{ id: string }>> {
  const where: Prisma.paymentsWhereInput = {
    tenant_id: tenantId,
    status: 'completed',
    invoice_id: null,
    deleted_at: null,
    NOT: { metadata: { path: ['needs_review'], equals: true } },
    ...paymentOrganizationWhere(actorScope, tenantId),
  };

  return readFinanceCohortSnapshot(
    prisma,
    {
      tenantId,
      context: 'Automatic reconciliation cohort',
      actorScope,
      paymentFilter: Prisma.sql`
        AND integrity_base_payment.status = 'completed'
        AND integrity_base_payment.invoice_id IS NULL
        AND COALESCE(
          integrity_base_payment.metadata -> 'needs_review',
          'false'::jsonb
        ) <> 'true'::jsonb
      `,
    },
    (tx) =>
      readCompleteSet(
        'payments eligible for automatic reconciliation',
        (take, cursorId) =>
          tx.payments.findMany({
            where,
            select: { id: true },
            orderBy: { id: 'asc' },
            take,
            ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
          }),
        { pageSize: AUTO_MATCH_PAGE_SIZE, ceiling: AUTO_MATCH_CEILING },
      ),
    30_000,
  );
}
