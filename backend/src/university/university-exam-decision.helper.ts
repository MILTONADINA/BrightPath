import { ConflictException } from '@nestjs/common';

/**
 * FR-004 registration decision policy. Every registration starts from a
 * non-approved state; 'registered' is the legacy non-approved value and is
 * treated as 'pending'. 'corrected' is reached only by correcting a decided
 * registration and cannot be left again.
 */
export const REGISTRATION_DECISION_STATUSES = [
  'approved',
  'denied',
  'cancelled',
  'expired',
  'corrected',
] as const;

export type RegistrationDecisionStatus =
  (typeof REGISTRATION_DECISION_STATUSES)[number];

const TRANSITIONS: Record<string, readonly RegistrationDecisionStatus[]> = {
  pending: ['approved', 'denied', 'cancelled', 'expired'],
  registered: ['approved', 'denied', 'cancelled', 'expired'],
  approved: ['cancelled', 'expired', 'corrected'],
  denied: ['corrected'],
  cancelled: ['corrected'],
  expired: ['corrected'],
};

/**
 * Legacy 'registered' rows are non-approved; they are normalized to 'pending'
 * inside the transition check, which is the only place the write path reads a
 * registration's from-state.
 */
function normalizeRegistrationStatus(status: string): string {
  return status === 'registered' ? 'pending' : status;
}

/** Refuse a transition not in the decision policy; returns the normalized from-state. */
export function assertRegistrationTransition(
  fromStatus: string,
  toStatus: RegistrationDecisionStatus,
): string {
  const from = normalizeRegistrationStatus(fromStatus);
  if (!(TRANSITIONS[from] ?? []).includes(toStatus)) {
    throw new ConflictException(
      `Registration cannot move from ${from} to ${toStatus}`,
    );
  }
  return from;
}
