import { unavailable } from './access-governance';
import type { GuardianTarget } from './guardian-context';

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
export function policyAllows(
  values: unknown,
  list: string,
  value: string,
): boolean {
  return (
    record(values) &&
    Array.isArray(values[list]) &&
    values[list].includes(value)
  );
}
export function receiptTarget(request: string): unknown {
  const decoded: unknown = JSON.parse(request);
  if (!record(decoded) || !record(decoded.input))
    unavailable('LMS.ACCESS.RECEIPT_INVALID');
  return decoded.input.target;
}
export function activeDecision(
  row: { state: string; effective_from: Date; effective_until: Date },
  now: Date,
): boolean {
  return (
    row.state === 'approved' &&
    row.effective_from <= now &&
    now < row.effective_until
  );
}
function isGuardianTarget(value: unknown): value is GuardianTarget {
  return (
    record(value) &&
    typeof value.materialId === 'string' &&
    typeof value.studentId === 'string' &&
    typeof value.guardianUserId === 'string' &&
    typeof value.purpose === 'string' &&
    (value.projection === 'summary' || value.projection === 'content') &&
    typeof value.publicationVersion === 'number' &&
    typeof value.releaseProfileVersion === 'string'
  );
}
/**
 * What a chain's LATEST guardian decision still grants, or null. Both guardian
 * reads judge a decision through this, so revocation, the window and a narrower
 * projection mean the same on each.
 */
export function currentGuardianGrant(
  row: {
    state: string;
    effective_from: Date;
    effective_until: Date;
    record_ref: string | null;
    request: string;
  },
  now: Date,
): { recordRef: string; target: GuardianTarget } | null {
  if (!row.record_ref || !activeDecision(row, now)) return null;
  const target = receiptTarget(row.request);
  return isGuardianTarget(target)
    ? { recordRef: row.record_ref, target }
    : null;
}
export function evidenceIsClear(request: string): boolean {
  const target = receiptTarget(request);
  return record(target) && target.evidenceState === 'clear';
}
