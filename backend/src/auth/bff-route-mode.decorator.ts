import { SetMetadata } from '@nestjs/common';

export const BFF_ROUTE_MODE_KEY = 'bffRouteMode';

/**
 * How the BFF intake gate treats a web-session route (ADR-005 Decision 6/7):
 * - login: anonymous ceremony, same-origin proof only (no session exists yet);
 * - handle: cookie + CSRF proof, principal NOT required (refresh/logout must
 *   work for an expired access JWT; custody is read by handle only);
 * - principal: cookie principal is resolved and live-revalidated before guards.
 * Any BFF route without this metadata is not a BFF route.
 */
export type BffRouteMode = 'login' | 'handle' | 'principal';

export const BffRoute = (mode: BffRouteMode) =>
  SetMetadata(BFF_ROUTE_MODE_KEY, mode);
