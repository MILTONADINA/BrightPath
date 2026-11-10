import { Injectable } from '@nestjs/common';
import type { UxJourneysCapability } from '../common/capabilities/ux-journeys.capabilities';

/**
 * Where feature 41 capability grants come from (OWNER-GRANT-001 is open: no
 * grant routes and no per-feature grant table exist). Answers the leaf school
 * in which the actor holds the capability, or null when it is not granted.
 * A role label is never consulted.
 */
export const UX_JOURNEYS_CAPABILITY_GRANTS = Symbol(
  'UX_JOURNEYS_CAPABILITY_GRANTS',
);

export interface UxJourneysCapabilityGrantPort {
  grantedOrganizationId(
    tenantId: string,
    actorUserId: string,
    capability: UxJourneysCapability,
  ): Promise<string | null>;
}

/** Default source: nothing is granted until an owner-approved source replaces it. */
@Injectable()
export class DenyAllUxJourneysCapabilityGrants
  implements UxJourneysCapabilityGrantPort
{
  grantedOrganizationId(): Promise<string | null> {
    return Promise.resolve(null);
  }
}
