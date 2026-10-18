import { Logger } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';

const logger = new Logger('FinancePlatformAudit');

/** Global plan authority does not require membership of an unrelated tenant. */
export function logSubscriptionPlanDeletion(
  audit: AuditService,
  tenantId: string | undefined,
  userId: string,
  planId: string,
  name: string,
): void {
  if (!tenantId) {
    // The tenant audit sink requires a real tenant; retain the platform action
    // in operational logs instead of inventing scope or blocking a global role.
    logger.warn(
      `Global subscription plan deleted; tenant audit attribution unavailable (planId=${planId}, userId=${userId})`,
    );
    return;
  }
  audit.log({
    tenantId,
    userId,
    action: 'DELETE',
    resourceType: 'SubscriptionPlan',
    resourceId: planId,
    changes: { name },
  });
}
