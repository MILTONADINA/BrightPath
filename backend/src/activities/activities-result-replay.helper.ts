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
    select: {
      result_id: true,
      version: true,
      value: true,
      source_ref: true,
      recorded_by: true,
      corrects_version: true,
      reason: true,
    },
  });
}

/** What a replayed intent must match (FR-009: key bound to actor and digest). */
export interface ResultReplayBinding {
  actorUserId: string;
  value: string;
  source_ref: string;
  /** Record replay: the participation; correction replay: null. */
  participationId: string | null;
  /** Correction replay: the result being corrected; record replay: null. */
  resultId: string | null;
  /** Correction replay: the base_version and reason the caller sent. */
  correction?: { baseVersion: number; reason: string };
}

function intentConflict() {
  return new DomainException(
    ErrorCode.ACTIVITY_INTENT_CONFLICT,
    'This intent was already used for a different request',
  );
}

/**
 * Intent replay returns the original result. The same intent against another
 * participation is a conflict (a different request), not a recovery. A
 * correction replay passes participationId null and only returns the original.
 */
export async function replayResultRecord(
  prisma: PrismaService,
  scope: LeafScope,
  row: {
    result_id: string;
    version: number;
    value: string;
    source_ref: string;
    recorded_by: string;
    corrects_version?: number | null;
    reason?: string | null;
  },
  bound: ResultReplayBinding,
) {
  if (
    row.recorded_by !== bound.actorUserId ||
    row.value !== bound.value ||
    row.source_ref !== bound.source_ref ||
    (bound.resultId !== null && row.result_id !== bound.resultId) ||
    (bound.correction !== undefined &&
      (row.corrects_version !== bound.correction.baseVersion ||
        row.reason !== bound.correction.reason))
  ) {
    throw intentConflict();
  }
  const participationId = bound.participationId;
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
      throw intentConflict();
    }
  }
  return {
    result_id: row.result_id,
    version: row.version,
    recognition: 'WITHHELD' as const,
  };
}

/**
 * The correction body, built from the activity_result_versions row the
 * correction wrote (or a same-intent replay found), so a replay answers the
 * first write's body (feature 03: "server returns the original outcome").
 * A version that corrects nothing was a recording, not this correction.
 */
export function resultCorrectionView(row: {
  result_id: string;
  version: number;
  corrects_version: number | null;
}) {
  if (row.corrects_version === null) throw intentConflict();
  return {
    result_id: row.result_id,
    version: row.version,
    corrects_version: row.corrects_version,
  };
}

/** Recognition intent replay: the same intent for another result is a conflict. */
export function replayRecognitionRecord(
  row: {
    id: string;
    result_id: string;
    state: string;
    audience: string;
    published_by: string;
  },
  resultId: string,
  input: { audience: string },
  actorUserId: string,
) {
  if (
    row.result_id !== resultId ||
    row.audience !== input.audience ||
    row.published_by !== actorUserId
  ) {
    throw intentConflict();
  }
  return {
    recognition_id: row.id,
    state: row.state as 'PUBLISHED',
    minimization: 'label_only' as const,
  };
}
