import { ConflictException } from '@nestjs/common';

/**
 * FR-011 invigilator lifecycle policy. An assignment moves only along the
 * lifecycle below; a role label or a stale base version can never create a
 * transition. Replacement is a separate operation that retires the old
 * assignment and starts a new one under the acknowledgment policy.
 */
export const INVIGILATOR_STATES = [
  'offered',
  'assigned',
  'confirmed',
  'declined',
  'replaced',
  'cancelled',
] as const;

export type InvigilatorState = (typeof INVIGILATOR_STATES)[number];

/** States an operator may move to through a plain transition. */
export const TRANSITION_TARGETS = [
  'assigned',
  'confirmed',
  'declined',
  'cancelled',
] as const;

const TRANSITIONS: Record<InvigilatorState, readonly InvigilatorState[]> = {
  offered: ['assigned', 'declined', 'cancelled'],
  assigned: ['confirmed', 'declined', 'cancelled'],
  confirmed: ['cancelled'],
  declined: [],
  replaced: [],
  cancelled: [],
};

const REPLACEABLE: readonly string[] = [
  'offered',
  'assigned',
  'confirmed',
  'declined',
];

/** Staff whose authority still covers an invigilation (not ended or lapsed). */
export const INVIGILATOR_STAFF_STATUSES = [
  'active',
  'probation',
  'on_leave',
] as const;

export function assertInvigilatorTransition(
  fromStatus: string,
  toStatus: InvigilatorState,
): void {
  if (!(INVIGILATOR_STATES as readonly string[]).includes(fromStatus)) {
    throw new ConflictException(
      `Invigilator assignment is in an unknown state ${fromStatus}`,
    );
  }
  const allowed = TRANSITIONS[fromStatus as InvigilatorState] ?? [];
  if (!allowed.includes(toStatus)) {
    throw new ConflictException(
      `Invigilator assignment cannot move from ${fromStatus} to ${toStatus}`,
    );
  }
}

export function assertReplaceable(fromStatus: string): void {
  if (!REPLACEABLE.includes(fromStatus)) {
    throw new ConflictException(
      `Invigilator assignment in ${fromStatus} cannot be replaced`,
    );
  }
}

/**
 * Staff authority that a current invigilation requires: an employed, not
 * deleted member whose contract (if dated) has not ended. Applied to both
 * assignment and replacement (FR-011).
 */
export function currentStaffAuthorityWhere(now: Date) {
  return {
    deleted_at: null,
    employment_status: { in: [...INVIGILATOR_STAFF_STATUSES] },
    OR: [{ contract_end_date: null }, { contract_end_date: { gte: now } }],
  };
}
