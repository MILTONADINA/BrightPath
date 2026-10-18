import { SetMetadata } from '@nestjs/common';

/**
 * Marks the tenant-data-free probes that remain reachable while no production
 * release profile has been approved.
 *
 * This is deliberately narrower than `@Public()`: public product operations
 * still require release authority. New uses are forbidden unless the fixed
 * trusted-computing-base contract and its independent review are updated.
 */
export const RELEASE_AUTHORITY_PROBE_KEY = 'releaseAuthorityProbe';

export const ReleaseAuthorityProbe = () =>
  SetMetadata(RELEASE_AUTHORITY_PROBE_KEY, true);
