import type { Prisma } from '@prisma/client';
import type { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import {
  projectApplication,
  type ApplicationRow,
} from './recruitment-application-model.helper';
import { reloadApplication } from './recruitment-application-write.helper';
import type { RequisitionActor } from './recruitment-requisition-model.helper';

export interface ApplicationIntent {
  intentId: string;
  operation: 'application.correct' | 'application.withdraw';
  applicationId: string;
  digest: string;
}

async function replayedApplicationId(
  db: Pick<Prisma.TransactionClient, 'recruitment_application_intents'>,
  actor: RequisitionActor,
  intent: ApplicationIntent,
): Promise<string | null> {
  const row = await db.recruitment_application_intents.findFirst({
    where: { tenant_id: actor.tenantId, intent_id: intent.intentId },
    select: { operation: true, digest: true, application_id: true },
  });
  if (!row) return null;
  if (
    row.operation !== intent.operation ||
    row.digest !== intent.digest ||
    row.application_id !== intent.applicationId
  ) {
    throw new DomainException(
      ErrorCode.RECRUITMENT_INTENT_CONFLICT,
      'This intent was already used for a different request',
    );
  }
  return row.application_id;
}

/**
 * Durable intent wrapper for application correction and withdrawal. The write,
 * its intent row and its audit row commit or roll back together; a replay (or a
 * race loser after a unique violation) returns the application the winning
 * intent produced.
 */
export async function runApplicationIntent(
  prisma: PrismaService,
  audit: AuditService,
  actor: RequisitionActor,
  intent: ApplicationIntent,
  write: (tx: Prisma.TransactionClient) => Promise<ApplicationRow>,
) {
  try {
    const row = await prisma.$transaction(async (tx) => {
      const replayId = await replayedApplicationId(tx, actor, intent);
      if (replayId) return reloadApplication(tx, actor, replayId);
      const written = await write(tx);
      await tx.recruitment_application_intents.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: written.organization_id,
          intent_id: intent.intentId,
          operation: intent.operation,
          digest: intent.digest,
          application_id: written.id,
          actor_user_id: actor.userId,
        },
      });
      await audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.userId,
          action: 'UPDATE',
          resourceType: 'recruitment_application',
          resourceId: written.id,
        },
        { tx },
      );
      return written;
    });
    return projectApplication(row);
  } catch (error) {
    if ((error as { code?: string }).code !== 'P2002') throw error;
    const winner = await replayedApplicationId(prisma, actor, intent);
    if (!winner) {
      throw new DomainException(
        ErrorCode.RECRUITMENT_INTENT_CONFLICT,
        'The application changed while it was being written',
      );
    }
    return projectApplication(await reloadApplication(prisma, actor, winner));
  }
}
