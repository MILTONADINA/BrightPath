import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { paymentPlanOrganizationSql } from './finance-organization-scope.helper';

/**
 * Heal plans stranded as active after every live installment was paid.
 *
 * The parent/child tenant predicates are both explicit because backend Prisma
 * bypasses RLS. EXISTS prevents an empty or fully soft-deleted schedule from
 * being mistaken for a completed plan.
 */
export async function reconcileCompletedPaymentPlans(
  prisma: PrismaService,
  tenantId: string,
  actorScope?: ActorOrganizationScope,
): Promise<void> {
  await prisma.$executeRaw(Prisma.sql`
    UPDATE public.payment_plans AS p
    SET status = 'completed', updated_at = NOW()
    WHERE p.tenant_id = ${tenantId}::uuid
      AND p.deleted_at IS NULL
      AND p.status = 'active'
      ${paymentPlanOrganizationSql(actorScope)}
      AND EXISTS (
        SELECT 1
        FROM public.payment_installments AS i
        WHERE i.payment_plan_id = p.id
          AND i.tenant_id = ${tenantId}::uuid
          AND i.deleted_at IS NULL
      )
      AND NOT EXISTS (
        SELECT 1
        FROM public.payment_installments AS i
        WHERE i.payment_plan_id = p.id
          AND i.tenant_id = ${tenantId}::uuid
          AND i.deleted_at IS NULL
          AND i.status IS DISTINCT FROM 'paid'
      )
  `);
}
