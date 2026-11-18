import { Prisma } from '@prisma/client';

/**
 * In-transaction audit for the journey's official records (publication, result version,
 * extension, lateness review). The audit row commits or rolls back with the record. The
 * change payload carries ids and states only, never learner content.
 */
export async function journeyAuditInTx(
  tx: Prisma.TransactionClient,
  entry: {
    tenantId: string;
    organizationId: string;
    actorId: string;
    action: string;
    resourceType: string;
    resourceId: string;
    changes: Record<string, string | number | boolean | null>;
  },
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: entry.tenantId,
      school_id: entry.organizationId,
      user_id: entry.actorId,
      action: entry.action,
      resource_type: entry.resourceType,
      resource_id: entry.resourceId,
      status: 'success',
      changes: entry.changes,
    },
  });
}
