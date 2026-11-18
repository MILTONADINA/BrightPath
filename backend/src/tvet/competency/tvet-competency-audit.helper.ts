import type { Prisma } from '@prisma/client';
import type { TvetCompetencySchool } from './tvet-competency-scope';
import { tvetCompetencyJson } from './tvet-competency-scope';

/**
 * In-transaction audit row for an official competency record. The payload
 * names ids and versions only: no learner names, outcome values or evidence.
 */
export async function writeTvetCompetencyAudit(
  tx: Prisma.TransactionClient,
  school: TvetCompetencySchool,
  userId: string,
  action: string,
  resourceType: string,
  resourceId: string,
  changes: Record<string, unknown>,
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: school.tenantId,
      school_id: school.organizationId,
      user_id: userId,
      action,
      resource_type: resourceType,
      resource_id: resourceId,
      changes: tvetCompetencyJson(changes),
      status: 'success',
    },
  });
}
