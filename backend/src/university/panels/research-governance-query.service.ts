import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { assertScopeCoversOrganization } from '../../common/organization-scope.helper';
import { requireSchoolNamedApprover } from '../../approver-grants/named-approver-check.helper';
import type { UniversityAuthorizationContext } from '../university-authorization-context.helper';
import { currentGovernanceResource } from './research-governance-read.helper';

/** Reads of the recorded decisions: the subject, or a named approver of that
 * family. Office, rank and administrator roles grant no read.
 */
@Injectable()
export class ResearchGovernanceQueryService {
  constructor(private readonly prisma: PrismaService) {}

  async current(
    context: UniversityAuthorizationContext,
    organizationId: string,
    resourceId: string,
    action: 'appoint' | 'issue',
    at = new Date(),
  ) {
    assertScopeCoversOrganization(context.organizationScope, organizationId);
    const scope = {
      tenant_id: context.tenantId,
      organization_id: organizationId,
    };
    const origin = await this.prisma.research_governance_decisions.findFirst({
      where: { ...scope, resource_id: resourceId, action },
    });
    await this.requireReader(context, organizationId, action, origin, at);
    const live = await currentGovernanceResource(
      this.prisma,
      context.tenantId,
      organizationId,
      resourceId,
      action,
      at,
    );
    if (!origin || !live) this.notFound();
    return origin;
  }

  async version(
    context: UniversityAuthorizationContext,
    organizationId: string,
    id: string,
    at = new Date(),
  ) {
    assertScopeCoversOrganization(context.organizationScope, organizationId);
    const row = await this.prisma.research_governance_decisions.findFirst({
      where: {
        id,
        tenant_id: context.tenantId,
        organization_id: organizationId,
      },
    });
    await this.requireReader(context, organizationId, row?.action, row, at);
    if (!row) this.notFound();
    return row;
  }

  private async requireReader(
    context: UniversityAuthorizationContext,
    organizationId: string,
    action: string | undefined,
    row: { subject_user_id: string } | null,
    at: Date,
  ): Promise<void> {
    if (row?.subject_user_id === context.userId) return;
    await requireSchoolNamedApprover(this.prisma, {
      tenantId: context.tenantId,
      organizationId,
      personId: context.userId,
      family:
        action === 'issue' || action === 'revoke'
          ? 'university.research_capabilities'
          : 'university.research_panels',
      at,
    });
  }

  private notFound(): never {
    throw new NotFoundException({ code: 'RESEARCH_GOVERNANCE_NOT_FOUND' });
  }
}
