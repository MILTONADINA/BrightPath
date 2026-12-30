/**
 * Feature 26 FR-004 (BP-AUDIT-ATOMICITY-001).
 *
 * Leased job/outbox rows carry a lease generation. Another instance may claim
 * only an expired generation, must revalidate authority before any new
 * effect, and a stale worker's completion loses compare-and-set.
 */

export interface LeaseRow {
  id: string;
  generation: number;
  claimedBy: string | null;
  leaseExpiresAt: Date | null;
  status: 'PENDING' | 'CLAIMED' | 'COMPLETED' | 'FAILED';
}

export type ClaimDecision =
  | { claim: true; nextGeneration: number }
  | { claim: false; reason: 'LEASE_HELD' | 'TERMINAL' };

export function decideClaim(row: LeaseRow, now: Date): ClaimDecision {
  if (row.status === 'COMPLETED' || row.status === 'FAILED') {
    return { claim: false, reason: 'TERMINAL' };
  }
  if (
    row.status === 'CLAIMED' &&
    row.leaseExpiresAt &&
    row.leaseExpiresAt.getTime() > now.getTime()
  ) {
    return { claim: false, reason: 'LEASE_HELD' };
  }
  return { claim: true, nextGeneration: row.generation + 1 };
}

/**
 * Compare-and-set predicate for completion: the update must match the id,
 * the generation the worker claimed and the worker identity. Use it as the
 * Prisma `where` of an `updateMany`; a count of 0 means the worker is stale.
 */
export function completionPredicate(
  id: string,
  claimedGeneration: number,
  workerId: string,
): { id: string; generation: number; claimed_by: string; status: 'CLAIMED' } {
  return {
    id,
    generation: claimedGeneration,
    claimed_by: workerId,
    status: 'CLAIMED',
  };
}

export function completionWon(updatedCount: number): boolean {
  return updatedCount === 1;
}

/**
 * On reclaim, a new effect is allowed only if authority still holds; the
 * existing effect set is always reconciled (never re-issued).
 */
export function reclaimAction(
  authorityStillValid: boolean,
  hasRecordedEffect: boolean,
): 'RECONCILE_EXISTING' | 'ISSUE_EFFECT' | 'STOP_NO_NEW_EFFECT' {
  if (hasRecordedEffect) return 'RECONCILE_EXISTING';
  return authorityStillValid ? 'ISSUE_EFFECT' : 'STOP_NO_NEW_EFFECT';
}
