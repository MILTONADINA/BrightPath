import { SetMetadata } from '@nestjs/common';

/**
 * Feature 39 FR-015: marks the release-control disable/receipt path that MUST
 * stay reachable while an emergency disable is in force (the containment and
 * reconciliation path). It grants no authority: the route keeps its own
 * authentication, operator role and BFF-channel checks.
 */
export const RELEASE_CONTROL_ROUTE_KEY = 'releaseControlRoute';

export const ReleaseControlRoute = () =>
  SetMetadata(RELEASE_CONTROL_ROUTE_KEY, true);
