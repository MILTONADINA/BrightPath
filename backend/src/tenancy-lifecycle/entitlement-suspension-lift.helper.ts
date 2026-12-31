import { ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import type { TenancyLifecycleLiftSuspensionDto } from './dto/entitlement-suspension.dto';
import { recordedEffectiveAt } from './tenant-restriction.helper';
import {
  readSuspension,
  recordSuspensionTransition,
} from './entitlement-suspension.helper';

/** The non-replay body of EntitlementSuspensionService.lift, inside its transaction. */
export async function liftSuspensionInTx(
  tx: Prisma.TransactionClient,
  tenantId: string,
  subscriptionId: string,
  suspensionId: string,
  actorUserId: string,
  dto: TenancyLifecycleLiftSuspensionDto,
  digest: string,
  now: Date,
) {
  const current = await readSuspension(
    tx,
    tenantId,
    subscriptionId,
    suspensionId,
  );
  // FR-008b AC2: suspending takes effect at once; lifting is a second
  // operator's act, so the one who applied it lifts nothing.
  if (current.suspended_by === actorUserId) {
    throw new ForbiddenException({
      code: ErrorCode.OPERATION_NOT_PERMITTED,
      message: 'A second operator must lift this suspension',
    });
  }
  // Concurrent lift loser (or an already closed window) sees the recorded state.
  if (current.state !== 'in_force') return current;
  const liftAt = recordedEffectiveAt(dto.effective_at, now);
  // A lift at or before the effective time cancels the suspension outright.
  const state =
    liftAt.getTime() <= current.effective_at.getTime() ? 'cancelled' : 'lifted';
  const won = await tx.entitlement_suspensions.updateMany({
    where: {
      id: suspensionId,
      tenant_id: tenantId,
      subscription_id: subscriptionId,
      state: 'in_force',
      version: current.version,
    },
    data: {
      state,
      lift_effective_at: liftAt,
      lift_reason: dto.reason,
      lifted_by: actorUserId,
      version: { increment: 1 },
    },
  });
  if (won.count !== 1) {
    return readSuspension(tx, tenantId, subscriptionId, suspensionId);
  }
  await recordSuspensionTransition(tx, {
    tenantId,
    subscriptionId,
    suspensionId,
    actorUserId,
    transition: 'lift',
    effectiveAt: liftAt,
    reason: dto.reason,
    intentId: dto.intent_id,
    digest,
  });
  return readSuspension(tx, tenantId, subscriptionId, suspensionId);
}
