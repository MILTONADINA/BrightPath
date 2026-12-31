import type { Prisma } from '@prisma/client';
import type { AuditService } from '../../audit/audit.service';
import type { SchoolGrantActor } from '../../common/school-grant-actor.helper';

/** The audit entry of one act, written in the act's own transaction. */
export function recordDecisionAct(
  audit: AuditService,
  tx: Prisma.TransactionClient,
  actor: SchoolGrantActor,
  action: 'CREATE' | 'UPDATE',
  resourceId: string,
  schoolId: string,
) {
  return audit.logAwait(
    {
      tenantId: actor.tenantId,
      userId: actor.userId,
      action,
      resourceType: 'finance.provider_operation_decision',
      resourceId,
      schoolId,
    },
    { tx },
  );
}
