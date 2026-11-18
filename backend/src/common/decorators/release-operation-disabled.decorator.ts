import { SetMetadata } from '@nestjs/common';

/**
 * Marks a controller or handler whose operation is not admitted by the active
 * release profile (FR-009 / O-53-4). ReleaseAdmissionGuard answers every
 * request to a marked operation with the registered 404
 * `RELEASE.OPERATION.DISABLED` before any guard, pipe or domain read runs, in
 * every runtime (development and test included), so no success path is
 * reachable while the profile does not enable the operation.
 */
export const RELEASE_OPERATION_DISABLED_KEY = 'releaseOperationDisabled';

export const ReleaseOperationDisabled = (operation: string) =>
  SetMetadata(RELEASE_OPERATION_DISABLED_KEY, operation);
