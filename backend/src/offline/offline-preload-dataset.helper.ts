import type {
  PreloadDatasetDescriptor,
  PreloadDatasetReason,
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

export interface PreloadDatasetInput {
  scoped: boolean;
  observedAt: Date;
  /** Collections that returned exactly their cap and may be truncated. */
  truncated: string[];
  maxAgeHours?: number | null;
}

/** Pure descriptor builder; the service supplies scope, instant and caps. */
export function describePreloadDataset(
  input: PreloadDatasetInput,
): PreloadDatasetDescriptor {
  const maxAgeHours = input.maxAgeHours ?? PRELOAD_DATASET_MAX_AGE_HOURS;
  const reasons: PreloadDatasetReason[] = [];
  if (!input.scoped) reasons.push('NO_AUTHORIZED_SCOPE');
  if (input.truncated.length > 0) reasons.push('CAPACITY_CAP_REACHED');
  if (maxAgeHours === null || !(maxAgeHours > 0)) {
    reasons.push('EXPIRY_POLICY_UNSET');
  }

  const expiresAt =
    input.scoped && maxAgeHours !== null && maxAgeHours > 0
      ? new Date(input.observedAt.getTime() + maxAgeHours * 3_600_000)
      : null;

  const completeness = !input.scoped
    ? 'NONE'
    : input.truncated.length > 0
      ? 'PARTIAL'
      : 'COMPLETE';

  return {
    dataset_id: PRELOAD_DATASET_ID,
    schema_version: PRELOAD_DATASET_SCHEMA_VERSION,
    observed_at: input.observedAt,
    completeness,
    page_count: 1,
    truncated_collections: input.truncated,
    expires_at: expiresAt,
    status: reasons.length === 0 ? 'AVAILABLE' : 'UNAVAILABLE',
    reasons,
  };
}
