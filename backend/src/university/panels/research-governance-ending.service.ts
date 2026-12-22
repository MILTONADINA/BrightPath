import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { assertScopeCoversOrganization } from '../../common/organization-scope.helper';
import type { UniversityAuthorizationContext } from '../university-authorization-context.helper';

/** Shared readers must check this on every new authorization decision.
 * No rewrite of historical grants or in-flight examined versions occurs.
 */
@Injectable()
export class ResearchGovernanceEndingService {
  constructor(private readonly prisma: PrismaService) {}

  async isEnded(
    context: UniversityAuthorizationContext,
    organizationId: string,
    resourceId: string,
    now = new Date(),
  ): Promise<boolean> {
    if (
      !context.tenantId ||
      !context.userId ||
      !organizationId ||
      !resourceId
    ) {
      throw new ForbiddenException({
        code: 'RESEARCH_GOVERNANCE_SCOPE_REQUIRED',
      });
    }
    assertScopeCoversOrganization(context.organizationScope, organizationId);
    return !!(await this.prisma.research_governance_decisions.findFirst({
      where: {
        tenant_id: context.tenantId,
        organization_id: organizationId,
        resource_id: resourceId,
        action: { in: ['end', 'revoke'] },
        valid_from: { lte: now },
      },
      select: { id: true },
    }));
  }
}
