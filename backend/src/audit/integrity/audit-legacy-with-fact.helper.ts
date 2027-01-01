import { Prisma } from '@prisma/client';
import { appendAuditFact, type AuditFactTx } from './audit-fact-writer.helper';
import { userMutationFact } from './user-mutation-fact.helper';

/** The legacy audit row write needs only `audit_logs.create`. */
export type AuditLogTx = {
  audit_logs: Pick<Prisma.TransactionClient['audit_logs'], 'create'>;
};

/** The legacy row plus the chained fact, on one transaction client. */
export type AuditLogWithFactTx = AuditLogTx & AuditFactTx;

/**
 * The legacy audit_logs row of a signed-in user's successful change, plus the
 * chained MUTATION fact on the same transaction client (feature 15 rollout
 * step 2, FR-002/FR-003, INV-TRUTH-036). A failed fact throws
 * AUDIT_WRITE_FAILED, so the business change and the legacy row roll back.
 *
 * The row must name the tenant, the school, the actor and the resource; the
 * types refuse a writer that can't, so it stays on the legacy row alone until
 * someone decides its scope. The fact takes ids only: the row's action as the
 * operation and `resource_type:resource_id` as the target. Never `changes`.
 */
export async function writeAuditWithFact(
  tx: AuditLogWithFactTx,
  args: {
    /** The chain needs organizations.id when it differs from schools.id. */
    organizationId?: string;
    data: Prisma.audit_logsUncheckedCreateInput & {
      tenant_id: string;
      school_id: string;
      user_id: string;
      action: string;
      resource_type: string;
      resource_id: string;
    };
  },
) {
  const { data } = args;
  const row = await tx.audit_logs.create({ data });
  await appendAuditFact(
    tx,
    userMutationFact({
      tenantId: data.tenant_id,
      organizationId: args.organizationId ?? data.school_id,
      operation: data.action,
      actorId: data.user_id,
      targetRef: `${data.resource_type}:${data.resource_id}`,
    }),
  );
  return row;
}
