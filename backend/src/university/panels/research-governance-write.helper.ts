import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { ResearchGovernanceCommand } from './research-governance-command';

export async function governanceResource(
  tx: Prisma.TransactionClient,
  tenantId: string,
  actorId: string,
  c: ResearchGovernanceCommand,
  staffId: string | null,
) {
  if (c.supersedesId) {
    const previous = await tx.research_governance_decisions.findFirst({
      where: {
        id: c.supersedesId,
        tenant_id: tenantId,
        organization_id: c.organizationId,
        subject_user_id: c.subjectUserId,
        project_id: c.projectId ?? null,
        capability: c.capability ?? null,
        action: c.action === 'end' ? 'appoint' : 'issue',
      },
    });
    if (
      !previous ||
      c.validFrom < previous.valid_from ||
      c.validFrom >= previous.valid_to ||
      c.validTo.getTime() !== previous.valid_to.getTime()
    ) {
      throw new ConflictException({
        code: 'RESEARCH_GOVERNANCE_BASE_CONFLICT',
      });
    }
    return previous.resource_id;
  }
  if (c.action === 'appoint' && c.projectId && staffId) {
    return (
      await tx.research_panel_members.create({
        data: {
          tenant_id: tenantId,
          organization_id: c.organizationId,
          project_id: c.projectId,
          staff_id: staffId,
          valid_from: c.validFrom,
          valid_to: c.validTo,
        },
      })
    ).id;
  }
  if (c.action === 'issue' && c.capability) {
    return (
      await tx.research_capability_grants.create({
        data: {
          tenant_id: tenantId,
          organization_id: c.organizationId,
          user_id: c.subjectUserId,
          capability: c.capability,
          valid_from: c.validFrom,
          valid_to: c.validTo,
          recorded_by: actorId,
        },
      })
    ).id;
  }
  throw new ConflictException({ code: 'RESEARCH_GOVERNANCE_BASE_CONFLICT' });
}
