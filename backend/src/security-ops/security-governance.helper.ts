import type { Prisma } from '@prisma/client';
import type { SecurityActor } from './security-operations.helper';

export {
  pageByField,
  type PageQuery,
} from '../common/security-content/governed-record.helper';

/** The tenant AND leaf-school predicate every governed query carries. */
export function schoolScope(actor: SecurityActor) {
  return { tenant_id: actor.tenantId, organization_id: actor.schoolId };
}

/** Audit row written in the same transaction as the effect (ids only). */
export async function auditGovernedRecord(
  tx: Pick<Prisma.TransactionClient, 'audit_logs'>,
  actor: SecurityActor,
  action: string,
  resourceType: string,
  resourceId: string,
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: actor.tenantId,
      user_id: actor.userId,
      school_id: actor.schoolId,
      action,
      resource_type: resourceType,
      resource_id: resourceId,
      changes: {},
      status: 'success',
    },
  });
}
