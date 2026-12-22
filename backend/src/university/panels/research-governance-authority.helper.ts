import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { UniversityAuthorizationContext } from '../university-authorization-context.helper';
import { assertScopeCoversOrganization } from '../../common/organization-scope.helper';
import {
  GOVERNANCE_OPERATIONS,
  type ResearchGovernanceCommand,
} from './research-governance-command';

export async function requireGovernanceApprover(
  tx: Prisma.TransactionClient,
  context: UniversityAuthorizationContext,
  c: ResearchGovernanceCommand,
  now: Date,
) {
  if (!context.tenantId || !context.userId) {
    throw new ForbiddenException({
      code: 'RESEARCH_GOVERNANCE_APPROVER_REQUIRED',
    });
  }
  assertScopeCoversOrganization(context.organizationScope, c.organizationId);
  if (context.userId === c.subjectUserId) {
    throw new ForbiddenException({ code: 'RESEARCH_GOVERNANCE_SELF_DECISION' });
  }
  const grants = await tx.access_grants.findMany({
    where: {
      tenant_id: context.tenantId,
      organization_id: c.organizationId,
      scope_kind: 'SCHOOL',
      principal_id: context.userId,
      operations: { has: GOVERNANCE_OPERATIONS[c.action] },
      status: 'ACTIVE',
      mfa_condition: 'NONE',
      effective_from: { lte: now },
      OR: [{ effective_to: null }, { effective_to: { gt: now } }],
      NOT: { granted_by: context.userId },
    },
    orderBy: { id: 'asc' },
    take: 100,
  });
  for (const grant of grants) {
    const revoked = await tx.access_grant_revocations.findFirst({
      where: {
        tenant_id: context.tenantId,
        organization_id: c.organizationId,
        grant_id: grant.id,
        revoked_at: { lte: now },
      },
    });
    if (!revoked) return grant.id;
  }
  throw new ForbiddenException({
    code: 'RESEARCH_GOVERNANCE_APPROVER_REQUIRED',
  });
}

export async function requireGovernanceSubject(
  tx: Prisma.TransactionClient,
  tenantId: string,
  c: ResearchGovernanceCommand,
) {
  const member = await tx.user_roles.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: c.organizationId,
      user_id: c.subjectUserId,
    },
    select: { id: true },
  });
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
  const staff = await tx.staff.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: c.organizationId,
      user_id: c.subjectUserId,
      deleted_at: null,
    },
    select: { id: true },
  });
  if (!project || !staff) {
    throw new NotFoundException({
      code: 'RESEARCH_GOVERNANCE_SUBJECT_NOT_FOUND',
    });
  }
  return staff.id;
}
