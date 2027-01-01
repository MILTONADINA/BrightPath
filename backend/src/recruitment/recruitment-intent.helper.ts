import type { Prisma } from '@prisma/client';
import type { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import { refusalsWriteNothing } from './recruitment-no-effect.helper';
import {
  intentDigest,
  type RequisitionActor,
  type RequisitionRow,
} from './recruitment-requisition-model.helper';
import {
  findIntentReplay,
  recordIntent,
  reloadScoped,
} from './recruitment-requisition-write.helper';

export interface RecruitmentIntent {
  intentId: string;
  operation: string;
  payload: unknown;
  /** The requisition the operation targets (absent for create). */
  requisitionId?: string;
  /** Read again before a stored answer is returned. */
  beforeReplay?: (
    tx: Prisma.TransactionClient,
    row: RequisitionRow,
  ) => Promise<void>;
}

/**
 * Durable intent wrapper for every requisition mutation. A replay with the
 * same intent, operation and digest returns the requisition that intent wrote;
 * a race loser (unique violation on the intent) re-reads the winner's result.
 * The write, its intent row and its audit commit or roll back together.
 */
export async function runRecruitmentIntent(
  prisma: PrismaService,
  actor: RequisitionActor,
  intent: RecruitmentIntent,
  write: (tx: Prisma.TransactionClient) => Promise<RequisitionRow>,
): Promise<RequisitionRow> {
  const digest = intentDigest(
    intent.operation,
    intent.requisitionId ?? null,
    intent.payload,
  );
  try {
    return await prisma.$transaction((tx) =>
      refusalsWriteNothing(async () => {
        const replayId = await findIntentReplay(
          tx,
          actor.tenantId,
          intent.intentId,
          intent.operation,
          digest,
          actor.userId,
        );
        if (replayId) {
          const stored = await reloadScoped(tx, actor, replayId);
          await intent.beforeReplay?.(tx, stored);
          return stored;
        }
        const row = await write(tx);
        await recordIntent(
          tx,
          actor,
          { intentId: intent.intentId, operation: intent.operation, digest },
          row,
        );
        return row;
      }),
    );
  } catch (error) {
    if ((error as { code?: string }).code !== 'P2002') throw error;
    const winnerId = await findIntentReplay(
      prisma,
      actor.tenantId,
      intent.intentId,
      intent.operation,
      digest,
      actor.userId,
    );
    if (!winnerId) {
      throw new DomainException(
        ErrorCode.RECRUITMENT_REQUISITION_STALE_DRAFT,
        'The requisition changed while it was being written',
      );
    }
    return reloadScoped(prisma, actor, winnerId);
  }
}

/** Attributable audit row, written inside the transaction that changed the official record. */
export function auditRecruitmentRow(
  audit: AuditService,
  tx: Prisma.TransactionClient,
  actor: RequisitionActor,
  action: 'CREATE' | 'UPDATE',
  row: RequisitionRow,
) {
  return audit.logAwait(
    {
      tenantId: actor.tenantId,
      userId: actor.userId,
      action,
      resourceType: 'recruitment_requisition',
      resourceId: row.id,
    },
    { tx },
  );
}
