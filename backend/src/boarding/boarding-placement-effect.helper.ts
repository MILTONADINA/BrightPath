import { createHash } from 'crypto';
import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { boardingBedAllocationWhere } from './boarding-organization-scope.helper';

/** FR-012: a bed placement declares ZERO_OR_ONE effect cardinality per intent. */
export const PLACEMENT_EFFECT_CARDINALITY = 'ZERO_OR_ONE';

type PlacementReader = Pick<Prisma.TransactionClient, 'bed_allocations'>;

export interface PlacementEffectInput {
  studentId: string;
  roomId: string;
  bedNumber: string;
  startDate: Date;
  placementReason: string;
  safeguardingReviewNote?: string | null;
  actorId: string;
  intentId: string;
}

/**
 * SHA-256 digest of the placement payload and the acting user. The intent id
 * is stored beside it: the same intent with the same digest replays the one
 * stored effect; the same intent with any other digest is a conflict.
 */
export function placementEffectDigest(input: PlacementEffectInput): string {
  const canonical = JSON.stringify([
    input.actorId,
    input.studentId,
    input.roomId,
    input.bedNumber,
    input.startDate.toISOString(),
    input.placementReason,
    input.safeguardingReviewNote ?? null,
  ]);
  return createHash('sha256').update(canonical).digest('hex');
}

/**
 * Returns the placement already recorded under this intent, or null when the
 * intent is new. Reads are scoped like every other boarding bed query.
 */
export async function findPlacementReplay(
  reader: PlacementReader,
  tenantId: string,
  scope: ActorOrganizationScope,
  intentId: string,
  digest: string,
) {
  const replay = await reader.bed_allocations.findFirst({
    where: {
      tenant_id: tenantId,
      intent_id: intentId,
      ...boardingBedAllocationWhere(tenantId, scope),
    },
  });
  if (!replay || replay.intent_id !== intentId) return null;
  if (replay.effect_digest === digest) return replay;
  throw intentConflict();
}

export function intentConflict() {
  return new ConflictException({
    code: 'INTENT_CONFLICT',
    message: 'Intent id was used for another placement',
  });
}
