import { offlineRecoveryUnavailable } from './offline-recovery.helper';
import {
  SYNC_OFFLINE_RELEASE_PROFILE,
  type SyncOfflineProfile,
  isDatasetListed,
} from '../sync/sync-offline-profile';

/**
 * Release-profile gate for the legacy offline preload bundle (features/
 * feature-57 FR-029, FR-028).
 *
 * GET /offline/preload predates the named, paginated dataset preload
 * (GET /sync/datasets/:datasetId/preload). It returns a capped, unpaginated,
 * multi-school bundle, and the signed release profile does not list it: the
 * profile's `datasets` holds only PRELOAD_DATASET_ID, which the paginated
 * route serves. FR-029 requires the server to refuse offline operations the
 * profile does not list, so the bundle is refused before any domain read.
 * Deny by default: listing this id is a profile-review decision, never
 * request input.
 *
 * The refusal is the one registered disabled-operation response (O-53-4 /
 * DC-5: byte-identical 404 RELEASE.OPERATION.DISABLED, no details), the same
 * answer an unknown operation gets (feature 28 US-28.2): naming the profile or
 * the dataset would make an unadmitted operation discoverable.
 */
export const LEGACY_OFFLINE_PRELOAD_BUNDLE_ID = 'legacy_offline_preload_bundle';

export function isOfflinePreloadBundleListed(
  profile: SyncOfflineProfile = SYNC_OFFLINE_RELEASE_PROFILE,
): boolean {
  return isDatasetListed(profile, LEGACY_OFFLINE_PRELOAD_BUNDLE_ID);
}

/** Throws RELEASE.OPERATION.DISABLED unless the profile lists the bundle. */
export function assertOfflinePreloadBundleListed(
  profile: SyncOfflineProfile = SYNC_OFFLINE_RELEASE_PROFILE,
): void {
  if (!isOfflinePreloadBundleListed(profile))
    throw offlineRecoveryUnavailable();
}
