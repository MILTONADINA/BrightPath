import { Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

const logger = new Logger('FinancePlatformAudit');

/**
 * INV-SEC-010: the deletion evidence is written with the delete, on the same
 * transaction client. A failed audit insert rolls the delete back instead of
 * being swallowed behind a reported success.
 */
/** Global plan authority does not require membership of an unrelated tenant. */
export async function logSubscriptionPlanDeletion(
  tx: Pick<Prisma.TransactionClient, 'audit_logs'>,
  tenantId: string | undefined,
  userId: string,
  planId: string,
  name: string,
): Promise<void> {
  if (!tenantId) {
    // The tenant audit sink requires a real tenant; retain the platform action
    // in operational logs instead of inventing scope or blocking a global role.
    logger.warn(
      `Global subscription plan deleted; tenant audit attribution unavailable (planId=${planId}, userId=${userId})`,
    );
    return;
  }
  await tx.audit_logs.create({
    data: {
      tenant_id: tenantId,
      user_id: userId,
      action: 'DELETE',
      resource_type: 'SubscriptionPlan',
      resource_id: planId,
      changes: { name },
      status: 'success',
    },
  });
}
