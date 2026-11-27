/**
 * Feature 42 FR-013 / O-34-2: approved BFF session limits and the release
 * comparison.
 *
 * Starting values are OPS-KEYS-001 (provisional, DECIDED-PENDING-EVIDENCE):
 * idle 3600 s, absolute 43200 s, login attempt 300 s, refresh attempt 30 s,
 * provider timeout 10000 ms. A limit may be SHORTENED at any time; it may be
 * lengthened only by a recorded decision that changes this approved policy.
 * The comparison therefore fails exactly one unit above the approved value and
 * passes at the approved value itself.
 */
export interface BffApprovedSessionPolicy {
  readonly idleMs: number;
  readonly absoluteMs: number;
  readonly loginAttemptMs: number;
  readonly refreshAttemptMs: number;
  readonly providerTimeoutMs: number;
}

export const OPS_KEYS_001_SESSION_POLICY: BffApprovedSessionPolicy =
  Object.freeze({
    idleMs: 3_600_000,
    absoluteMs: 43_200_000,
    loginAttemptMs: 300_000,
    refreshAttemptMs: 30_000,
    providerTimeoutMs: 10_000,
  });

export type BffSessionPolicyField = keyof BffApprovedSessionPolicy;

export interface BffSessionPolicyDrift {
  readonly field: BffSessionPolicyField;
  readonly approved: number;
  readonly actual: number;
  readonly reason: 'LONGER_THAN_APPROVED' | 'INVALID';
}

const FIELDS: readonly BffSessionPolicyField[] = [
  'idleMs',
  'absoluteMs',
  'loginAttemptMs',
  'refreshAttemptMs',
  'providerTimeoutMs',
];

/** Release comparison: empty array means the runtime policy is admissible. */
export function compareBffSessionPolicy(
  actual: BffApprovedSessionPolicy,
  approved: BffApprovedSessionPolicy = OPS_KEYS_001_SESSION_POLICY,
): BffSessionPolicyDrift[] {
  const drift: BffSessionPolicyDrift[] = [];
  for (const field of FIELDS) {
    const value = actual[field];
    if (!Number.isSafeInteger(value) || value < 1) {
      drift.push({
        field,
        approved: approved[field],
        actual: value,
        reason: 'INVALID',
      });
    } else if (value > approved[field]) {
      drift.push({
        field,
        approved: approved[field],
        actual: value,
        reason: 'LONGER_THAN_APPROVED',
      });
    }
  }
  return drift;
}

export class BffSessionPolicyDriftError extends Error {
  constructor(readonly fields: readonly BffSessionPolicyField[]) {
    // Field names only: limits are not secrets, but nothing else is echoed.
    super(`BFF session policy drift: ${fields.join(', ')}`);
    this.name = 'BffSessionPolicyDriftError';
  }
}

export function assertBffSessionPolicy(
  actual: BffApprovedSessionPolicy,
  approved: BffApprovedSessionPolicy = OPS_KEYS_001_SESSION_POLICY,
): BffApprovedSessionPolicy {
  const drift = compareBffSessionPolicy(actual, approved);
  if (drift.length > 0)
    throw new BffSessionPolicyDriftError(drift.map((d) => d.field));
  return Object.freeze({ ...actual });
}

/**
 * Exact boundary evaluation used by expiry checks: a deadline is expired at
 * `now >= deadline + skew`. `skewMs` is an explicit argument (no default
 * tolerance is approved; see open question in the feature 42 handoff), so a
 * caller can prove the boundary at skew 0 and at its configured skew.
 */
export function isPastSessionBoundary(
  deadlineMs: number,
  nowMs: number,
  skewMs: number,
): boolean {
  if (!Number.isFinite(deadlineMs) || !Number.isFinite(nowMs)) return true;
  if (!Number.isSafeInteger(skewMs) || skewMs < 0) return true;
  return nowMs >= deadlineMs + skewMs;
}
