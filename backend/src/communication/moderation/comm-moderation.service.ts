import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  COMM_CAPABILITY_GRANTS,
  requireCommCapability,
  type CommCapabilityGrantSource,
} from '../outbox/comm-capability-grants';
import type {
  CommModerationAppealDto,
  CommModerationAppealOutcomeDto,
  CommModerationCaseResponseDto,
  CommModerationDecisionDto,
  CommModerationStepResponseDto,
  CommModerationTriageDto,
} from '../dto/comm-moderation.dto';
import {
  MODERATION_ACTOR_CONFLICTED,
  MODERATION_CASE_UNAVAILABLE,
  deriveModerationState,
  isConflictedActor,
  toStepResponse,
} from './comm-moderation-rules.helper';
import { loadModerationCase } from './comm-moderation-case.helper';
import {
  appendModerationStep,
  type ModerationStepRequest,
} from './comm-moderation-step.helper';

/**
 * features/feature-09 FR-007, FR-008, FR-011. Triage, decision, appeal and appeal outcome
 * are separate append-only steps, each behind its own capability and a conflict check.
 * A report is never a finding; the case state is derived from the steps. Tenant predicate
 * on every query; each step and its audit row commit in one transaction.
 */
@Injectable()
export class CommModerationService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(COMM_CAPABILITY_GRANTS)
    private readonly grants: CommCapabilityGrantSource,
  ) {}

  triage(
    t: string,
    actor: string,
    reportId: string,
    dto: CommModerationTriageDto,
  ) {
    return this.step(t, actor, reportId, {
      kind: 'TRIAGE',
      outcome: dto.outcome,
      reasons: dto.reasons,
      intentId: dto.intent_id,
      capability: 'communication.moderation.triage',
    });
  }

  decide(
    t: string,
    actor: string,
    reportId: string,
    dto: CommModerationDecisionDto,
  ) {
    return this.step(t, actor, reportId, {
      kind: 'DECISION',
      outcome: dto.outcome,
      reasons: dto.reasons,
      intentId: dto.intent_id,
      capability: 'communication.moderation.decide',
    });
  }

  appeal(
    t: string,
    actor: string,
    reportId: string,
    dto: CommModerationAppealDto,
  ) {
    return this.step(t, actor, reportId, {
      kind: 'APPEAL',
      outcome: 'filed',
      reasons: dto.reasons,
      intentId: dto.intent_id,
      capability: null,
    });
  }

  resolveAppeal(
    t: string,
    actor: string,
    reportId: string,
    dto: CommModerationAppealOutcomeDto,
  ) {
    return this.step(t, actor, reportId, {
      kind: 'OUTCOME',
      outcome: dto.outcome,
      reasons: dto.reasons,
      intentId: dto.intent_id,
      capability: 'communication.moderation.appeal.resolve',
    });
  }

  /** The minimum evidence view. A conflicted actor is refused. */
  async view(
    tenantId: string,
    actorId: string,
    reportId: string,
  ): Promise<CommModerationCaseResponseDto> {
    await requireCommCapability(this.grants, {
      tenantId,
      organizationId: null,
      actorId,
      capability: 'communication.moderation.view',
    });
    const found = await loadModerationCase(this.prisma, tenantId, reportId);
    if (!found) throw new NotFoundException(MODERATION_CASE_UNAVAILABLE);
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

  private async step(
    tenantId: string,
    actorId: string,
    reportId: string,
    req: ModerationStepRequest,
  ): Promise<CommModerationStepResponseDto> {
    if (req.capability) {
      await requireCommCapability(this.grants, {
        tenantId,
        organizationId: null,
        actorId,
        capability: req.capability,
      });
    }
    return appendModerationStep(this.prisma, tenantId, actorId, reportId, req);
  }
}
