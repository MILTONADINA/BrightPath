import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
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

  async requireCapability(
    context: UniversityAuthorizationContext,
    capability: ResearchCapability,
    organizationId: string,
  ): Promise<void> {
    const { tenantId, userId } = context;
    const grants = await this.prisma.research_capability_grants.findMany({
      where: {
        tenant_id: tenantId,
        user_id: userId,
        organization_id: organizationId,
        capability,
      },
    });
    const nowMs = Date.now();
    if (
      grants.some((grant) =>
        isCapabilityGrantCurrent(grant, organizationId, nowMs),
      )
    )
      return;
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
