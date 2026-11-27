import { createHash } from 'crypto';
import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * BP-BOARDING-LEAVE-APPROVE-001 (FR-012): a leave decision is a ZERO_OR_ONE
 * effect bound to the client intent_id. The effect digest covers the actor,
 * the leave, the decision, its reason and the custody snapshot it was made on.
 * The same intent with the same digest replays the stored decision; the same
 * intent with any other digest is refused and changes nothing.
 */

type IntentReader = Pick<Prisma.TransactionClient, 'boarding_leave_decisions'>;

export interface LeaveDecisionEffect {
  actorId: string;
  leaveId: string;
  decision: 'APPROVE' | 'REJECT';
  reason: string | null;
  custodySnapshotRef: string | null;
}

/** The client intent a decision is bound to (carried from the DTO). */
export interface LeaveDecisionIntent {
  intentId: string;
  custodySnapshotRef: string | null;
}

export function leaveDecisionDigest(effect: LeaveDecisionEffect): string {
  const canonical = JSON.stringify([
    effect.actorId,
    effect.leaveId,
    effect.decision,
    effect.reason,
    effect.custodySnapshotRef,
  ]);
  return createHash('sha256').update(canonical).digest('hex');
}

export function leaveDecisionIntentConflict() {
  return new ConflictException({
    code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    message: 'Intent id was used for another leave decision',
  });
}

/**
 * True when this intent already recorded this exact decision on this leave
 * (the caller returns the stored result). False when the intent is new.
 * Throws the conflict when the intent names another leave or another payload.
 */
export async function isLeaveDecisionReplay(
  reader: IntentReader,
  tenantId: string,
  leaveId: string,
  intentId: string,
  digest: string,
): Promise<boolean> {
  const stored = await reader.boarding_leave_decisions.findFirst({
    where: { tenant_id: tenantId, intent_id: intentId },
    select: { leave_id: true, effect_digest: true },
  });
  if (!stored) return false;
  if (stored.leave_id === leaveId && stored.effect_digest === digest) {
    return true;
  }
  throw leaveDecisionIntentConflict();
}
