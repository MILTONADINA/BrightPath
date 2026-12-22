import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { RESEARCH_CAPABILITY_IDS } from '../common/capabilities/research-supervision.capabilities';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { currentGovernanceResource } from './panels/research-governance-read.helper';
import {
  isCapabilityGrantCurrent,
  type ResearchCapability,
} from './research-capability.helper';

/**
 * UniversityResearchCapabilityService - FR-001 / FR-007. Denies, before any
 * effect, a research write whose actor does not hold the named capability in
 * the project's school. The denial is audited without the protected payload.
 */
@Injectable()
export class UniversityResearchCapabilityService {
  constructor(private readonly prisma: PrismaService) {}

  /** Non-throwing check: true only for a current grant in the school. */
  async holdsCapability(
    context: UniversityAuthorizationContext,
    capability: ResearchCapability,
    organizationId: string,
  ): Promise<boolean> {
    const { tenantId, userId } = context;
    // Closed vocabulary: an id outside the catalogue is never held (fail closed).
    if (!(RESEARCH_CAPABILITY_IDS as readonly string[]).includes(capability)) {
      return false;
    }
    const grants = await this.prisma.research_capability_grants.findMany({
      where: {
        tenant_id: tenantId,
        user_id: userId,
        organization_id: organizationId,
        capability,
      },
      take: 100,
    });
    const nowMs = Date.now();
    for (const grant of grants) {
      if (
        isCapabilityGrantCurrent(grant, organizationId, nowMs) &&
        (await currentGovernanceResource(
          this.prisma,
          tenantId,
          organizationId,
          grant.id,
          'issue',
          new Date(nowMs),
        ))
      )
        return true;
    }
    return false;
  }

  async requireCapability(
    context: UniversityAuthorizationContext,
    capability: ResearchCapability,
    organizationId: string,
  ): Promise<void> {
    const { tenantId, userId } = context;
    if (await this.holdsCapability(context, capability, organizationId)) return;
    await this.prisma.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: userId,
        action: 'research.authority.denied',
        resource_type: 'research_capability',
        resource_id: null,
        school_id: organizationId,
        changes: { capability },
        status: 'denied',
      },
    });
    throw new DomainException(
      ErrorCode.RESEARCH_AUTHORITY_MISSING,
      'The research capability for this action is not granted',
      { missingCapability: capability },
    );
  }
}
