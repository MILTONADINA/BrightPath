/**
 * Feature 77 FR-039: a stored supervision, appointment or result answer is
 * released again only to its actor while they still hold the capability (stored
 * grant or named approver) at the answer's school, with this session's second
 * factor.
 */
import { ForbiddenException } from '@nestjs/common';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { SchoolApproverNominationSource } from '../auth/role-grants/school-approver-nomination.source';
import { sessionFactorProven } from '../auth/role-grants/session-second-factor';
import { ErrorCode } from '../common/errors/error-codes';
import { StepUpRefusal } from '../common/errors/step-up-refusal.exception';
import type { ReplayView } from '../common/interceptors/idempotency.interceptor';
import type { ResearchCapability } from './research-capability.helper';
import { UniversityResearchCapabilityService } from './university-research-capability.service';

export function researchHeldReplayView(
  capability: ResearchCapability,
): ReplayView {
  return async (prisma, tenantId, cached) => {
    const answer = cached as {
      organization_id?: string;
      acted_by?: string;
    } | null;
    const held =
      !!tenantId &&
      !!answer?.acted_by &&
      !!answer.organization_id &&
      (await new UniversityResearchCapabilityService(
        prisma,
        new AuthoritySourceResolver(
          prisma,
          new SchoolApproverNominationSource(prisma),
        ),
      ).holdsCapability(
        { tenantId, userId: answer.acted_by },
        capability,
        answer.organization_id,
      ));
    if (!held)
      throw new ForbiddenException({
        code: ErrorCode.RESEARCH_AUTHORITY_MISSING,
        message: 'The research capability for this action is not granted',
      });
    if (!sessionFactorProven(answer.acted_by as string))
      throw new StepUpRefusal(
        ErrorCode.SECURITY_STEP_UP_REQUIRED,
        'Verify your second factor for this research duty.',
      );
    return cached;
  };
}
