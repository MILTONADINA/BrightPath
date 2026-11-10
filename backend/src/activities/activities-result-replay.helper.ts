import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import type { LeafScope } from './activities-facts.port';

/** Intent replay lookup for activity result versions (tenant + leaf predicated). */
export function findResultVersionByIntent(
  prisma: PrismaService,
  scope: LeafScope,
  intentId: string,
) {
  return prisma.activity_result_versions.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      intent_id: intentId,
    },
    select: { result_id: true, version: true },
  });
}

/**
 * Intent replay returns the original result. The same intent against another
 * participation is a conflict (a different request), not a recovery. A
 * correction replay passes participationId null and only returns the original.
 */
export async function replayResultRecord(
  prisma: PrismaService,
  scope: LeafScope,
  row: { result_id: string; version: number },
  participationId: string | null,
) {
  if (participationId !== null) {
    const result = await prisma.activity_results.findFirst({
      where: {
        id: row.result_id,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
      },
      select: { participation_id: true },
    });
    if (!result || result.participation_id !== participationId) {
      throw new DomainException(
        ErrorCode.ACTIVITY_INTENT_CONFLICT,
        'This intent was already used for a different request',
      );
    }
  }
  return {
    result_id: row.result_id,
    version: row.version,
    recognition: 'WITHHELD' as const,
  };
}

/** Recognition intent replay: the same intent for another result is a conflict. */
export function replayRecognitionRecord(
  row: { id: string; result_id: string; state: string },
  resultId: string,
) {
  if (row.result_id !== resultId) {
    throw new DomainException(
      ErrorCode.ACTIVITY_INTENT_CONFLICT,
      'This intent was already used for a different request',
    );
  }
  return {
    recognition_id: row.id,
    state: row.state as 'PUBLISHED',
    minimization: 'label_only' as const,
  };
}
