import { createHash } from 'node:crypto';
import type {
  PreloadLeaseState,
  PreloadLeaseSummary,
} from '../offline/offline-preload.types';

/**
 * Authorization lease rules (features/feature-57 FR-003, US-57.1,
 * BP-OFFLINE-PRELOAD-001). Pure functions only: every instant is the server
 * clock handed in by the caller, so a device restart or a stale wall clock can
 * never prolong a lease.
 *
 * Lease duration is an undecided profile value (open question 2, LB-33: "none
 * invented"). It is deliberately null: while unset the server issues NO lease
 * and every preload is labelled UNAVAILABLE with LEASE_UNAVAILABLE.
 */
export const SYNC_AUTHORIZATION_LEASE_HOURS: number | null = null;

/** DI token so a reviewed profile (or a test) can supply the duration. */
export const SYNC_LEASE_POLICY = Symbol('SYNC_LEASE_POLICY');

export interface SyncLeasePolicy {
  /** Lease duration in hours; null = undecided, no lease is issued. */
  leaseHours: number | null;
}

export const DEFAULT_SYNC_LEASE_POLICY: SyncLeasePolicy = {
  leaseHours: SYNC_AUTHORIZATION_LEASE_HOURS,
};

export type SyncLeaseRevocationReason =
  | 'SCOPE_REVOKED'
  | 'SCOPE_NARROWED'
  | 'RELATIONSHIP_CHANGED';

/** The persisted lease columns the rules read. */
export interface SyncLeaseRow {
  id: string;
  issued_at: Date;
  expires_at: Date;
  revoked_at: Date | null;
  revocation_reason: string | null;
  expiry_recorded_at: Date | null;
  relationship_version: string;
}

export interface SyncLeasePartition {
  principalId: string;
  tenantId: string;
  schoolId: string;
  datasetId: string;
}

/** Partition = principal + tenant + school leaf + dataset (sha-256 hex). */
export function leasePartitionKey(partition: SyncLeasePartition): string {
  return createHash('sha256')
    .update('brightpath:sync-lease-partition:v1\0', 'utf8')
    .update(
      [
        partition.principalId,
        partition.tenantId,
        partition.schoolId,
        partition.datasetId,
      ].join('\0'),
      'utf8',
    )
    .digest('hex');
}

/**
 * Relationship/assignment version: the canonical sorted set of roles that
 * authorize the preload in this school. Any change ends the lease.
 */
export function relationshipVersion(roles: readonly string[]): string {
  return [...new Set(roles.map((r) => r.trim()).filter(Boolean))]
    .sort()
    .join(',');
}

/** True when `current` lost any role the lease was issued under. */
export function isNarrowed(leased: string, current: string): boolean {
  const now = new Set(current.split(',').filter(Boolean));
  return leased
    .split(',')
    .filter(Boolean)
    .some((role) => !now.has(role));
}

export function isLeaseDurationSet(hours: number | null): hours is number {
  return typeof hours === 'number' && Number.isFinite(hours) && hours > 0;
}

/** Terminal states first: a revoked or expired lease never becomes ACTIVE. */
export function leaseState(lease: SyncLeaseRow, now: Date): PreloadLeaseState {
  if (lease.revoked_at) return 'REVOKED';
  if (lease.expiry_recorded_at) return 'EXPIRED';
  if (lease.expires_at.getTime() <= now.getTime()) return 'EXPIRED';
  return 'ACTIVE';
}

export function issuedExpiry(now: Date, hours: number): Date {
  return new Date(now.getTime() + hours * 3_600_000);
}

/**
 * Monotonic renewal: only an ACTIVE lease renews, and the new expiry is never
 * earlier than the current one. Returns null when renewal is refused.
 */
export function renewedExpiry(
  lease: SyncLeaseRow,
  now: Date,
  hours: number,
): Date | null {
  if (leaseState(lease, now) !== 'ACTIVE') return null;
  const candidate = issuedExpiry(now, hours).getTime();
  return new Date(Math.max(candidate, lease.expires_at.getTime()));
}

export function leaseSummary(
  lease: SyncLeaseRow | null,
  now: Date,
  token: string | null,
): PreloadLeaseSummary {
  if (!lease) {
    return {
      lease_id: null,
      state: 'UNAVAILABLE',
      issued_at: null,
      expires_at: null,
      token: null,
    };
  }
  const state = leaseState(lease, now);
  return {
    lease_id: lease.id,
    state,
    issued_at: lease.issued_at,
    expires_at: lease.expires_at,
    token: state === 'ACTIVE' ? token : null,
  };
}
