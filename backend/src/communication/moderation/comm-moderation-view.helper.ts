import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { CommCapabilityGrantSource } from '../outbox/comm-capability-grants';
import type { CommModerationCaseResponseDto } from '../dto/comm-moderation.dto';
import {
  assertCaseSchoolHeld,
  heldModerationSchools,
} from './comm-moderation-authority.helper';
import { caseOrigin, loadModerationCase } from './comm-moderation-case.helper';
import type { ModerationAuthorityClient } from './comm-moderation-decision.helper';
import {
  MODERATION_ACTOR_CONFLICTED,
  MODERATION_CASE_UNAVAILABLE,
  deriveModerationState,
  isConflictedActor,
  toStepResponse,
} from './comm-moderation-rules.helper';

/**
 * features/feature-09 FR-011, FR-024.b. The minimum evidence view of one case:
 * the view grant at the case's school, and never a party to the message.
 */
export async function viewModerationCase(
  prisma: ModerationAuthorityClient,
  grants: CommCapabilityGrantSource,
  tenantId: string,
  actorId: string,
  reportId: string,
): Promise<CommModerationCaseResponseDto> {
  const held = await heldModerationSchools(
    grants,
    {
      tenantId,
      actorId,
      capability: 'communication.moderation.view',
    },
    prisma,
  );
  const found = await loadModerationCase(prisma, tenantId, reportId, actorId);
  if (!found) throw new NotFoundException(MODERATION_CASE_UNAVAILABLE);
  await assertCaseSchoolHeld(prisma, tenantId, caseOrigin(found), held);
  if (isConflictedActor(actorId, found.parties)) {
    throw new ForbiddenException(MODERATION_ACTOR_CONFLICTED);
  }
  const { report, steps } = found;
  return {
    report_id: report.id,
    state: deriveModerationState(steps),
    purpose: report.purpose,
    reason_code: report.reason_code,
    evidence_digest: report.evidence_digest,
    steps: steps.map(toStepResponse),
  };
}
