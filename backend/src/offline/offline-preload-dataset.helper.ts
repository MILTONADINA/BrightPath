import {
  PRELOAD_STALE_REASONS,
  type PreloadDatasetCapacity,
  type PreloadDatasetDescriptor,
  type PreloadDatasetReason,
  type PreloadDatasetStatus,
  type PreloadLeaseState,
  type PreloadLeaseSummary,
} from './offline-preload.types';

/**
 * Named dataset descriptor for the staff preload bundle (features/feature-57
 * FR-001, BP-OFFLINE-PRELOAD-001). Every bundle states what it is, how complete
 * it is and whether it may be shown as current. Anything short of a complete,
 * unexpired, authorized set is labelled UNAVAILABLE with coded reasons; the
 * server never labels a partial or unbounded set as complete.
 */
export const PRELOAD_DATASET_ID = 'staff_offline_preload';
export const PRELOAD_DATASET_SCHEMA_VERSION = 1;

/**
 * Maximum age of a preload dataset in hours. The value is an owner decision
 * (FR-001 requires an expiry but features/feature-57 names no figure), so it is
 * deliberately unset: no default is invented. While unset the dataset is
 * labelled UNAVAILABLE with EXPIRY_POLICY_UNSET and never claims currency.
 */
export const PRELOAD_DATASET_MAX_AGE_HOURS: number | null = null;

/**
 * Row bound per collection of the staff preload dataset (FR-001 capacity).
 * These are the reviewed in-repo bundle caps sized for low-end devices; the
 * byte bound is a profile value that is not decided, so it stays null.
 */
export const PRELOAD_DATASET_ROW_CAPS = {
  students: 1000,
  classes: 500,
  subjects: 500,
  attendance: 1000,
  messages: 200,
} as const;

export const PRELOAD_DATASET_MAX_BYTES: number | null = null;

export interface PreloadDatasetInput {
  scoped: boolean;
  observedAt: Date;
  /** Collections that returned exactly their cap and may be truncated. */
  truncated: string[];
  maxAgeHours?: number | null;
  /** Server-derived source version of the rows read (FR-001). */
  sourceVersion?: string | null;
  /** Total pages of the dataset; defaults to the single bundle page. */
  pageCount?: number;
  /** True while later pages of the dataset remain undelivered. */
  morePages?: boolean;
  capacity?: PreloadDatasetCapacity;
  revocationPolicy?: string | null;
  /** Lease observed on this request; omitted by the legacy bundle route. */
  lease?: PreloadLeaseSummary;
  /** Scope or continuity reasons observed by the caller (FR-003). */
  observed?: PreloadDatasetReason[];
}

const LEASE_REASON: Partial<Record<PreloadLeaseState, PreloadDatasetReason>> = {
  UNAVAILABLE: 'LEASE_UNAVAILABLE',
  EXPIRED: 'LEASE_EXPIRED',
  REVOKED: 'LEASE_REVOKED',
};

/**
 * STALE when content the device may hold was valid and must now lock; else
 * UNAVAILABLE when any reason is present; AVAILABLE only with no reason.
 */
export function preloadDatasetStatus(
  reasons: readonly PreloadDatasetReason[],
): PreloadDatasetStatus {
  if (
    reasons.some((r) =>
      (PRELOAD_STALE_REASONS as readonly string[]).includes(r),
    )
  ) {
    return 'STALE';
  }
  return reasons.length === 0 ? 'AVAILABLE' : 'UNAVAILABLE';
}

/** Pure descriptor builder; the service supplies scope, instant and caps. */
export function describePreloadDataset(
  input: PreloadDatasetInput,
): PreloadDatasetDescriptor {
  const maxAgeHours = input.maxAgeHours ?? PRELOAD_DATASET_MAX_AGE_HOURS;
  const found: PreloadDatasetReason[] = [];
  if (!input.scoped) found.push('NO_AUTHORIZED_SCOPE');
  if (input.truncated.length > 0) found.push('CAPACITY_CAP_REACHED');
  if (maxAgeHours === null || !(maxAgeHours > 0)) {
    found.push('EXPIRY_POLICY_UNSET');
  }
  if (input.morePages) found.push('PARTIAL_PAGE');
  const leaseReason = input.lease ? LEASE_REASON[input.lease.state] : undefined;
  if (leaseReason) found.push(leaseReason);
  found.push(...(input.observed ?? []));
  const reasons = [...new Set(found)];

  const ageExpiry =
    input.scoped && maxAgeHours !== null && maxAgeHours > 0
      ? new Date(input.observedAt.getTime() + maxAgeHours * 3_600_000)
      : null;
  const leaseExpiry =
    input.lease?.state === 'ACTIVE' ? input.lease.expires_at : null;
  const bounds = [ageExpiry, leaseExpiry].filter(
    (d): d is Date => d instanceof Date,
  );
  const expiresAt =
    bounds.length === 0
      ? null
      : new Date(Math.min(...bounds.map((d) => d.getTime())));

  // Never COMPLETE while any reason is present (FR-001).
  const completeness = !input.scoped
    ? 'NONE'
    : reasons.length > 0
      ? 'PARTIAL'
      : 'COMPLETE';

  const descriptor: PreloadDatasetDescriptor = {
    dataset_id: PRELOAD_DATASET_ID,
    schema_version: PRELOAD_DATASET_SCHEMA_VERSION,
    observed_at: input.observedAt,
    completeness,
    page_count: input.pageCount ?? 1,
    truncated_collections: input.truncated,
    expires_at: expiresAt,
    status: preloadDatasetStatus(reasons),
    reasons,
  };
  if (input.sourceVersion !== undefined) {
    descriptor.source_version = input.sourceVersion;
  }
  if (input.capacity) descriptor.capacity = input.capacity;
  if (input.revocationPolicy !== undefined) {
    descriptor.revocation_policy = input.revocationPolicy;
  }
  if (input.lease) descriptor.lease = input.lease;
  return descriptor;
}
