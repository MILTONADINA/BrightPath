import {
  SYNC_OPERATION_IDS,
  SyncOperationId,
} from './sync-operation-catalogue';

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
}

export const SYNC_OFFLINE_RELEASE_PROFILE: SyncOfflineProfile = {
  profile_id: 'native-offline-operations',
  profile_version: 1,
  operations: SYNC_OPERATION_IDS,
};

export function isOperationListed(
  profile: SyncOfflineProfile,
  operationId: string,
): boolean {
  return (profile.operations as readonly string[]).includes(operationId);
}
