import type { Prisma } from '@prisma/client';
import { unavailable, type Receipt } from './governed-policy-helper';
import { receiptValues } from './governed-policy-stored';

export interface PolicyWindow {
  effectiveFrom: string;
  effectiveUntil: string | null;
}

/** Normalises a supplied window; an end must follow the start. */
export function policyWindow(
  effectiveFrom: string,
  effectiveUntil: string | null,
): PolicyWindow {
  const from = new Date(effectiveFrom);
  const until = effectiveUntil === null ? null : new Date(effectiveUntil);
  if (
    !Number.isFinite(from.getTime()) ||
    (until && (!Number.isFinite(until.getTime()) || until <= from))
  )
    unavailable('ALUMNI_POLICY_WINDOW_INVALID');
  return {
    effectiveFrom: from.toISOString(),
    effectiveUntil: until?.toISOString() ?? null,
  };
}

function startOf(payload: Prisma.JsonValue): Date {
  if (
    !payload ||
    typeof payload !== 'object' ||
    Array.isArray(payload) ||
    typeof payload.effectiveFrom !== 'string'
  )
    unavailable('ALUMNI_POLICY_VALUES_INVALID');
  return new Date(payload.effectiveFrom);
}

/** A new version may replace one that has not started yet, never backdate one in force. */
export function assertPublishWindow(
  next: Pick<PolicyWindow, 'effectiveFrom'>,
  previous: Receipt | null,
  now: Date,
) {
  if (new Date(next.effectiveFrom) < now)
    unavailable('ALUMNI_POLICY_WINDOW_STALE');
  if (!previous) return;
  const from = startOf(receiptValues(previous));
  if (from <= now && new Date(next.effectiveFrom) <= from)
    unavailable('ALUMNI_POLICY_WINDOW_STALE');
}
