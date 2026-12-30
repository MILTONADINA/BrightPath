/**
 * Feature 77 FR-026..FR-028: who may govern a school's research rules. The
 * stored grant is the only authority (no role label, no rank), it needs a
 * second factor, and impersonation is refused before any read by the
 * controllers (research-impersonation.helper.ts).
 */
import { ForbiddenException, Logger, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { holdsCapability } from '../auth/role-grants/school-capability-holding.helper';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import { ErrorCode } from '../common/errors/error-codes';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { researchSchoolWhere } from './university-research-progress.helper';

export const RESEARCH_GOVERNANCE_CAPABILITY = {
  DECISION_VOCABULARY: 'research.decision_vocabulary.manage',
  EXAMINER_RULE: 'research.examiner_rule.manage',
  FAMILY_ACTIVATION: 'research.family_activation.manage',
} as const;

const logger = new Logger('ResearchGovernance');

export async function requireResearchGrant(
  prisma: PrismaService,
  context: UniversityAuthorizationContext,
  organizationId: string,
  capability: string,
): Promise<void> {
  assertScopeCoversOrganization(
    context.organizationScope,
    organizationId,
    'that school',
  );
  const held = await holdsCapability(
    context.tenantId,
    organizationId,
    capability,
    context.userId,
    new Date(),
    prisma,
    context.secondFactorVerified === true,
  );
  if (held) return;
  // Closed words only: no person, tenant or school.
  logger.warn(`research_governance_denied_total{capability=${capability}}`);
  throw new ForbiddenException({ code: ErrorCode.OPERATION_NOT_PERMITTED });
}

/** The school of a programme of the caller's scope, after the grant check. */
export async function governedProgrammeSchool(
  prisma: PrismaService,
  context: UniversityAuthorizationContext,
  programmeId: string,
  capability: string,
): Promise<string> {
  const programme = await prisma.programs.findFirst({
    where: {
      id: programmeId,
      tenant_id: context.tenantId,
      ...researchSchoolWhere(context.organizationScope),
    },
    select: { organization_id: true },
  });
  if (!programme?.organization_id)
    throw new NotFoundException('Programme not found');
  await requireResearchGrant(
    prisma,
    context,
    programme.organization_id,
    capability,
  );
  return programme.organization_id;
}
