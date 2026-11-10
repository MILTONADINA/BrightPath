import type { Prisma } from '@prisma/client';
import type { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import {
  type CheckOperation,
  type CheckRow,
} from './recruitment-check-model.helper';
import type { RequisitionActor } from './recruitment-requisition-model.helper';

export interface CheckIntent {
  intentId: string;
  operation: CheckOperation;
  digest: string;
}

/** Tenant- and school-scoped reload; out of scope or missing answers 404 without disclosure. */
export async function reloadCheck(
  db: Pick<Prisma.TransactionClient, 'recruitment_checks'>,
  actor: RequisitionActor,
  id: string,
): Promise<CheckRow> {
  const row = await db.recruitment_checks.findFirst({
    where: {
      id,
      tenant_id: actor.tenantId,
      ...(actor.scope.tenantWide
        ? {}
        : { organization_id: { in: actor.scope.organizationIds } }),
    },
  });
  if (!row) {
    throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Check not found');
  }
  return row;
}

async function replayedCheckId(
  db: Pick<Prisma.TransactionClient, 'recruitment_check_intents'>,
  actor: RequisitionActor,
  intent: CheckIntent,
): Promise<string | null> {
  const row = await db.recruitment_check_intents.findFirst({
    where: { tenant_id: actor.tenantId, intent_id: intent.intentId },
    select: { operation: true, digest: true, check_id: true },
  });
  if (!row) return null;
  if (row.operation !== intent.operation || row.digest !== intent.digest) {
    throw new DomainException(
      ErrorCode.RECRUITMENT_INTENT_CONFLICT,
      'This intent was already used for a different request',
    );
  }
  return row.check_id;
}

/**
 * Durable intent wrapper for recording, disputing and resolving a check. The
 * write, its intent row and its audit row commit or roll back together; a replay
 * (or a race loser after a unique violation) returns what the winning intent made.
 */
export async function runCheckIntent(
  prisma: PrismaService,
  audit: AuditService,
  actor: RequisitionActor,
  intent: CheckIntent,
  write: (tx: Prisma.TransactionClient) => Promise<CheckRow>,
): Promise<CheckRow> {
  try {
    return await prisma.$transaction(async (tx) => {
      const replayId = await replayedCheckId(tx, actor, intent);
      if (replayId) return reloadCheck(tx, actor, replayId);
      const row = await write(tx);
      await tx.recruitment_check_intents.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: row.organization_id,
          intent_id: intent.intentId,
          operation: intent.operation,
          digest: intent.digest,
          check_id: row.id,
          actor_user_id: actor.userId,
        },
      });
      await audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.userId,
          action: intent.operation === 'check.record' ? 'CREATE' : 'UPDATE',
          resourceType: 'recruitment_check',
          resourceId: row.id,
          schoolId: row.organization_id,
          changes: { operation: intent.operation },
        },
        { tx },
      );
      return row;
    });
  } catch (error) {
    if ((error as { code?: string }).code !== 'P2002') throw error;
    const winner = await replayedCheckId(prisma, actor, intent);
    if (!winner) {
      throw new DomainException(
        ErrorCode.RECRUITMENT_INTENT_CONFLICT,
        'The check changed while it was being written',
      );
    }
    return reloadCheck(prisma, actor, winner);
  }
}
