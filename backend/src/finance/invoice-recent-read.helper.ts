import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { invoiceOrganizationWhere } from './finance-organization-scope.helper';
import { Prisma } from '@prisma/client';
import { assertRecentInvoiceRelationIntegrity } from './finance-recent-relation-integrity.helper';

export async function findRecentInvoices(
  prisma: PrismaService,
  userId: string,
  limit: number,
  actorScope?: ActorOrganizationScope,
) {
  const user = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!user?.tenant_id) return [];

  const tenantId = user.tenant_id;
  const take = Math.min(Math.max(Number(limit) || 10, 1), 100); // justified: bounded recent-row query count, not money.
  return prisma.$transaction(
    async (tx) => {
      await assertRecentInvoiceRelationIntegrity(
        tx,
        tenantId,
        take,
        actorScope,
      );
      return tx.invoices.findMany({
        where: {
          tenant_id: tenantId,
          deleted_at: null,
          ...invoiceOrganizationWhere(actorScope, tenantId),
        },
        take,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        include: {
          students: {
            select: {
              first_name: true,
              last_name: true,
              admission_number: true,
            },
          },
        },
      });
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      timeout: 10_000,
    },
  );
}
