import type { Prisma } from '@prisma/client';
import type { AssignmentContext } from './assignment-lifecycle.helper';

/** The value-free audit fact of one boarding assignment decision. */
export async function auditBoardingAssignment(
  tx: Prisma.TransactionClient,
  context: AssignmentContext,
  kind: 'welfare' | 'placement',
  id: string,
  action: string,
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: context.tenantId,
      school_id: context.schoolId,
      user_id: context.actorId,
      action: `boarding.${kind}.assignment.${action.toLowerCase()}`,
      resource_type: `boarding_${kind}_assignment`,
      resource_id: id,
      changes: { action },
      status: 'success',
    },
  });
}
