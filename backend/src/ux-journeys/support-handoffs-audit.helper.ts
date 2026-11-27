import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { HandoffRefusal } from '../common/graph-ux-journeys-policy-helper';

const logger = new Logger('SupportHandoffs');

type AuditDb = Pick<Prisma.TransactionClient, 'audit_logs'>;

export interface SupportHandoffActor {
  tenantId: string;
  userId: string;
}

/** Effect audit, written in the SAME transaction as the effect it records. */
export async function auditSupportHandoff(
  db: AuditDb,
  actor: SupportHandoffActor,
  action: 'support.handoff.created' | 'support.handoff.reconciled',
  handoffId: string,
): Promise<void> {
  await db.audit_logs.create({
    data: {
      tenant_id: actor.tenantId,
      user_id: actor.userId,
      action,
      resource_type: 'support_handoff',
      resource_id: handoffId,
      changes: {} as Prisma.InputJsonValue,
      status: 'success',
    },
  });
}

/**
 * A refused handoff is audited by operation and reason only: no subject,
 * school, intent or payload is echoed (SEC-ERR-AC-002, CLAUDE.md rule 8).
 */
export async function auditSupportHandoffRefusal(
  db: AuditDb,
  actor: SupportHandoffActor,
  operation: 'create' | 'read' | 'reconcile',
  reason: HandoffRefusal,
): Promise<void> {
  logger.log(
    JSON.stringify({
      message: 'UX_SIGNAL',
      signal: 'scope_refusal',
      operation,
      reason,
    }),
  );
  await db.audit_logs.create({
    data: {
      tenant_id: actor.tenantId,
      user_id: actor.userId,
      action: 'support.handoff.refused',
      resource_type: 'support_handoff',
      resource_id: null,
      changes: { operation, reason } as Prisma.InputJsonValue,
      status: 'denied',
    },
  });
}
