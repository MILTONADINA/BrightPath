import { ConflictException } from '@nestjs/common';

export interface InvigilatorReplayBinding {
  invigilatorId: string;
  operation: 'transition' | 'replace' | 'correct';
  /** Null when the target status is derived from the stored transition. */
  toStatus: string | null;
  actorUserId: string;
  reason: string;
  expectedVersion: number;
}

/**
 * API_DESIGN_SPEC:38: the key is bound to the actor, the scope and the
 * effect-defining digest. A replayed invigilator intent answers only the actor
 * who recorded it, for the same assignment, operation, target status, reason
 * (stored trimmed) and base version; any difference is the typed 409 and never
 * the stored answer.
 */
export function assertSameInvigilatorIntent<
  T extends {
    invigilator_id: string;
    operation: string;
    to_status: string;
    actor_user_id: string;
    reason: string;
    base_version: number;
  },
>(existing: T, bound: InvigilatorReplayBinding): T {
  if (
    existing.invigilator_id !== bound.invigilatorId ||
    existing.operation !== bound.operation ||
    (bound.toStatus !== null && existing.to_status !== bound.toStatus) ||
    existing.actor_user_id !== bound.actorUserId ||
    existing.reason !== bound.reason.trim() ||
    existing.base_version !== bound.expectedVersion
  ) {
    throw new ConflictException(
      'intent_id was already used for another transition',
    );
  }
  return existing;
}
