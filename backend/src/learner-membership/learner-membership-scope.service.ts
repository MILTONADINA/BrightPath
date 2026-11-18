import { Inject, Injectable } from '@nestjs/common';
import type { LearnerMembershipCapability } from '../common/capabilities/learner-membership.capabilities';
import {
  LEARNER_MEMBERSHIP_CAPABILITY_GRANTS,
  type LearnerMembershipCapabilityGrantPort,
} from './learner-membership-capability-grants.port';
import { capabilityNotGranted } from './learner-membership-errors.helper';

/** Server-derived scope of one feature-22 call (FR-001). */
export interface LearnerMembershipScope {
  tenantId: string;
  organizationId: string;
  actorId: string;
  capability: LearnerMembershipCapability;
}

/**
 * Controller-side resolver (INV-TENANCY-002 / ADR-006): tenant and actor come
 * from the verified token; the leaf and the authority both come from the
 * capability grant. No grant answers 403 before any domain read.
 */
@Injectable()
export class LearnerMembershipScopeService {
  constructor(
    @Inject(LEARNER_MEMBERSHIP_CAPABILITY_GRANTS)
    private readonly grants: LearnerMembershipCapabilityGrantPort,
  ) {}

  async resolve(
    tenantId: string,
    actorId: string,
    capability: LearnerMembershipCapability,
  ): Promise<LearnerMembershipScope> {
    const organizationId = await this.grants.grantedOrganizationId(
      tenantId,
      actorId,
      capability,
    );
    if (!organizationId) throw capabilityNotGranted();
    return { tenantId, organizationId, actorId, capability };
  }

  /** First granted capability of a read set; a holder of none is refused. */
  async resolveAny(
    tenantId: string,
    actorId: string,
    capabilities: readonly LearnerMembershipCapability[],
  ): Promise<LearnerMembershipScope> {
    for (const capability of capabilities) {
      const organizationId = await this.grants.grantedOrganizationId(
        tenantId,
        actorId,
        capability,
      );
      if (organizationId) {
        return { tenantId, organizationId, actorId, capability };
      }
    }
    throw capabilityNotGranted();
  }

  /** True when the actor holds `capability` in exactly the scope's leaf. */
  async holdsInLeaf(
    scope: LearnerMembershipScope,
    capability: LearnerMembershipCapability,
  ): Promise<boolean> {
    const organizationId = await this.grants.grantedOrganizationId(
      scope.tenantId,
      scope.actorId,
      capability,
    );
    return organizationId === scope.organizationId;
  }
}
