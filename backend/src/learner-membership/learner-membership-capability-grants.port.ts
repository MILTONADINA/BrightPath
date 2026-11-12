import { Injectable } from '@nestjs/common';
import type { LearnerMembershipCapability } from '../common/capabilities/learner-membership.capabilities';

/**
 * Where capability grants come from (OWNER-GRANT-001 is open: no grant routes
 * and no per-feature grant table exist). Answers the ADR-006 school leaf in
 * which the actor holds the capability, or null when it is not granted.
 */
export const LEARNER_MEMBERSHIP_CAPABILITY_GRANTS = Symbol(
  'LEARNER_MEMBERSHIP_CAPABILITY_GRANTS',
);

export interface LearnerMembershipCapabilityGrantPort {
  grantedOrganizationId(
    tenantId: string,
    actorUserId: string,
    capability: LearnerMembershipCapability,
  ): Promise<string | null>;
}

/** Default source: nothing is granted until an owner-approved grant source replaces it. */
@Injectable()
export class DenyAllLearnerMembershipCapabilityGrants implements LearnerMembershipCapabilityGrantPort {
  grantedOrganizationId(): Promise<string | null> {
    return Promise.resolve(null);
  }
}
