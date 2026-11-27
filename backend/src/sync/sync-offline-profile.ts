import {
  SYNC_OPERATION_IDS,
  SyncOperationId,
} from './sync-operation-catalogue';
import { PRELOAD_DATASET_ID } from '../offline/offline-preload-dataset.helper';

/**
 * Release profile listing the offline operations the server accepts (features/
 * feature-57 FR-029). An operation absent from the profile is refused with
 * SYNC.OPERATION.NOT_LISTED before any write. The profile is reviewed in-repo
 * code, never request input.
 *
 * Not yet cryptographically signed: no signing key or verification path exists
 * in this repository, so the signature step is an open question, not a claim.
 */
export interface SyncOfflineProfile {
  profile_id: string;
  profile_version: number;
  operations: readonly SyncOperationId[];
  /**
   * Named preload datasets the server serves (US-57.1, FR-001). A dataset id
   * absent here is refused with SYNC.DATASET.NOT_LISTED before any read.
   */
  datasets: readonly string[];
}

export const SYNC_OFFLINE_RELEASE_PROFILE: SyncOfflineProfile = {
  profile_id: 'native-offline-operations',
  profile_version: 1,
  operations: SYNC_OPERATION_IDS,
  datasets: [PRELOAD_DATASET_ID],
};

export function isOperationListed(
  profile: SyncOfflineProfile,
  operationId: string,
): boolean {
  return (profile.operations as readonly string[]).includes(operationId);
}

export function isDatasetListed(
  profile: SyncOfflineProfile,
  datasetId: string,
): boolean {
  return profile.datasets.includes(datasetId);
}
