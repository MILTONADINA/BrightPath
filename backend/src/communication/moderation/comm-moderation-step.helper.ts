import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service';
import type { CommunicationCapability } from '../../common/capabilities/communication.capabilities';
import type { CommModerationStepResponseDto } from '../dto/comm-moderation.dto';
import {
  MODERATION_ACTOR_CONFLICTED,
  MODERATION_APPEAL_NOT_PARTY,
  MODERATION_CASE_UNAVAILABLE,
  MODERATION_CONCURRENT_STEP,
  MODERATION_INTENT_REUSED,
  MODERATION_REVIEWER_NOT_INDEPENDENT,
  MODERATION_STEP_NOT_ALLOWED,
  REQUIRED_STATE,
  deriveModerationState,
  isConflictedActor,
  isDecisionActor,
  stepDigest,
  toStepResponse,
  type ModerationKind,
} from './comm-moderation-rules.helper';
import {
  loadModerationCase,
  type ModerationCase,
} from './comm-moderation-case.helper';

export interface ModerationStepRequest {
  kind: ModerationKind;
  outcome: string;
  reasons: string;
  intentId: string;
  /** null for a party action (the appeal) that carries no reviewer capability. */
  capability: CommunicationCapability | null;
}

/**
 * Appends one moderation step in a single transaction: replay by intent_id, the
 * state and conflict checks against the case as it stands inside the transaction, the
 * step and its audit row. The step sequence is unique per case, so two concurrent steps
 * cannot both commit.
 */
export async function appendModerationStep(
  prisma: Pick<PrismaService, '$transaction'>,
  tenantId: string,
  actorId: string,
  reportId: string,
  req: ModerationStepRequest,
): Promise<CommModerationStepResponseDto> {
  const digest = stepDigest({
    reportId,
    kind: req.kind,
    outcome: req.outcome,
    reasons: req.reasons,
  });
  try {
    return await prisma.$transaction(async (tx) => {
      const replay = await tx.comm_moderation_steps.findFirst({
        where: { tenant_id: tenantId, intent_id: req.intentId },
      });
      if (replay) {
        if (replay.request_digest !== digest || replay.actor_id !== actorId) {
          throw new ConflictException(MODERATION_INTENT_REUSED);
        }
        return toStepResponse(replay);
      }
      const found = await loadModerationCase(tx, tenantId, reportId);
      if (!found) throw new NotFoundException(MODERATION_CASE_UNAVAILABLE);
      assertStepAllowed(actorId, req, found);
      const row = await tx.comm_moderation_steps.create({
        data: {
          tenant_id: tenantId,
          report_id: reportId,
          seq: found.steps.length + 1,
          kind: req.kind,
          outcome: req.outcome,
          actor_id: actorId,
          capability: req.capability,
          conflict_checked_at: new Date(),
          reasons: req.reasons,
          intent_id: req.intentId,
          request_digest: digest,
        },
      });
      await tx.audit_logs.create({
        data: {
          tenant_id: tenantId,
          user_id: actorId,
          action: 'CREATE',
          resource_type: 'comm_moderation_step',
          resource_id: row.id,
          changes: { kind: row.kind, outcome: row.outcome, seq: row.seq },
          status: 'success',
        },
      });
      return toStepResponse(row);
    });
  } catch (err) {
    if ((err as { code?: string }).code === 'P2002') {
      throw new ConflictException(MODERATION_CONCURRENT_STEP);
    }
    throw err;
  }
}

function assertStepAllowed(
  actorId: string,
  req: ModerationStepRequest,
  found: ModerationCase,
): void {
  if (deriveModerationState(found.steps) !== REQUIRED_STATE[req.kind]) {
    throw new ConflictException(MODERATION_STEP_NOT_ALLOWED);
  }
  if (req.kind === 'APPEAL') {
    // Only the author of the decided message may appeal; no reviewer capability.
    if (actorId !== found.parties.senderId) {
      throw new ForbiddenException(MODERATION_APPEAL_NOT_PARTY);
    }
    return;
  }
  if (isConflictedActor(actorId, found.parties)) {
    throw new ForbiddenException(MODERATION_ACTOR_CONFLICTED);
  }
  if (req.kind === 'OUTCOME' && isDecisionActor(actorId, found.steps)) {
    throw new ForbiddenException(MODERATION_REVIEWER_NOT_INDEPENDENT);
  }
}
