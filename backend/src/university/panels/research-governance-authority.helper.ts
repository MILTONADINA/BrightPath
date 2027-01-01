import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { UniversityAuthorizationContext } from '../university-authorization-context.helper';
import { assertScopeCoversOrganization } from '../../common/organization-scope.helper';
import type { ResearchGovernanceCommand } from './research-governance-command';
import { schoolMember } from '../../approver-grants/approver-grants-read.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import { requireResearchApprover } from '../university-research-named-approver.helper';

export async function requireGovernanceApprover(
  prisma: PrismaService,
  tx: Prisma.TransactionClient,
  context: UniversityAuthorizationContext,
  c: ResearchGovernanceCommand,
) {
  if (!context.tenantId || !context.userId) {
    throw new ForbiddenException({
      code: 'RESEARCH_GOVERNANCE_APPROVER_REQUIRED',
    });
  }
  assertScopeCoversOrganization(context.organizationScope, c.organizationId);
  // The DTO admits canonical uuid spelling only; case is ignored.
  if (context.userId.toLowerCase() === c.subjectUserId.toLowerCase()) {
    throw new ForbiddenException({ code: 'RESEARCH_GOVERNANCE_SELF_DECISION' });
  }
  return requireResearchApprover(
    prisma,
    {
      tenantId: context.tenantId,
      organizationId: c.organizationId,
      personId: context.userId,
      family:
        c.action === 'appoint' || c.action === 'end'
          ? 'university.research_panels'
          : 'university.research_capabilities',
    },
    tx,
  );
}

/** A new decision needs the person to be in the school. An ending does not:
 * someone who has left must still be endable, and the ending is bound to them
 * by the row or the ledger origin it names (research-governance-write.helper).
 */
export async function requireGovernanceSubject(
  tx: Prisma.TransactionClient,
  tenantId: string,
  c: ResearchGovernanceCommand,
) {
  const ending = c.action === 'end' || c.action === 'revoke';
  const member =
    ending ||
    (await schoolMember(tx, tenantId, c.organizationId, c.subjectUserId));
  if (!member) {
    throw new NotFoundException({
      code: 'RESEARCH_GOVERNANCE_SUBJECT_NOT_FOUND',
    });
  }
  if (!c.projectId) return null;
  const project = await tx.research_projects.findFirst({
    where: {
      id: c.projectId,
      tenant_id: tenantId,
      student_program_enrollments: {
        is: {
          tenant_id: tenantId,
          programs: {
            is: { tenant_id: tenantId, organization_id: c.organizationId },
          },
        },
      },
    },
    select: { id: true },
  });
  const staff = ending
    ? null
    : await tx.staff.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: c.organizationId,
          user_id: c.subjectUserId,
          deleted_at: null,
        },
        select: { id: true },
      });
  if (!project || (!ending && !staff)) {
    throw new NotFoundException({
      code: 'RESEARCH_GOVERNANCE_SUBJECT_NOT_FOUND',
    });
  }
  return staff?.id ?? null;
}
