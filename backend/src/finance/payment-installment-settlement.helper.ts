import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';

export interface SettledInstallment {
  id: string;
  amount: unknown;
  due_date: Date;
  status: string;
  paid_date: Date | null;
}

const installmentSelect = {
  id: true,
  amount: true,
  due_date: true,
  status: true,
  paid_date: true,
} as const;

/**
 * Settle one installment while holding the parent plan's row lock.
 *
 * The stable parent lock serializes concurrent payments for different
 * installments in the same plan. Without it, two transactions settling the
 * final two installments can each miss the other's uncommitted write and both
 * leave the plan active. Rechecking completion even for an already-paid retry
 * also repairs plans stranded by that old race or the earlier non-atomic path.
 */
export async function settlePaymentInstallment(
  prisma: PrismaService,
  tenantId: string,
  planId: string,
  installmentId: string,
): Promise<SettledInstallment> {
  // paid_date is @db.Date, so persist the tenant's calendar day rather than the
  // server's UTC day when a new settlement is written.
  const paidDate = new Date(await resolveTenantLocalDate(prisma, tenantId));

  return prisma.$transaction(async (tx) => {
    const [plan] = await tx.$queryRaw<Array<{ id: string; status: string }>>(
      Prisma.sql`
      SELECT id, status FROM public.payment_plans
      WHERE id = ${planId}::uuid
        AND tenant_id = ${tenantId}::uuid
        AND deleted_at IS NULL
      FOR UPDATE
    `,
    );
    if (!plan) {
      throw new NotFoundException(`Payment plan ${planId} not found`);
    }

    const installment = await tx.payment_installments.findFirst({
      where: {
        id: installmentId,
        tenant_id: tenantId,
        payment_plan_id: planId,
        deleted_at: null,
      },
      select: installmentSelect,
    });
    if (!installment) {
      throw new NotFoundException(`Installment ${installmentId} not found`);
    }

    const settled =
      installment.status === 'paid'
        ? installment
        : await tx.payment_installments.update({
            where: { id: installment.id, tenant_id: tenantId },
            data: {
              status: 'paid',
              paid_date: paidDate,
              paid_amount: installment.amount,
              updated_at: new Date(),
            },
            select: installmentSelect,
          });

    const stillOpen = await tx.payment_installments.count({
      where: {
        tenant_id: tenantId,
        payment_plan_id: planId,
        deleted_at: null,
        status: { not: 'paid' },
      },
    });
    if (stillOpen === 0 && plan.status !== 'completed') {
      await tx.payment_plans.update({
        where: { id: planId, tenant_id: tenantId },
        data: { status: 'completed', updated_at: new Date() },
      });
    }
    return settled;
  });
}
