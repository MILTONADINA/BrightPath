import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { paymentOrganizationWhere } from './finance-organization-scope.helper';
import { readFinanceCohortSnapshot } from './finance-relation-integrity-preflight.helper';
import { financeForbidden } from './finance-refusal';

export async function loadUserScopedReconciliationPayment(
  prisma: PrismaService,
  userId: string,
  paymentId: string,
  actorScope?: ActorOrganizationScope,
): Promise<{ tenantId: string; amount: Prisma.Decimal }> {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  const tenantId = profile?.tenant_id;
  if (!tenantId) throw financeForbidden('Tenant context required');
  const payment = await readFinanceCohortSnapshot(
    prisma,
    {
      tenantId,
      context: 'Reconciliation payment lookup',
      actorScope,
      paymentFilter: Prisma.sql`AND integrity_base_payment.id = ${paymentId}::uuid`,
    },
    (tx) =>
      tx.payments.findFirst({
        where: {
          id: paymentId,
          tenant_id: tenantId,
          deleted_at: null,
          ...paymentOrganizationWhere(actorScope, tenantId),
        },
        select: { amount: true },
      }),
  );
  if (!payment) throw new NotFoundException('Payment not found');
  return { tenantId, amount: payment.amount };
}
