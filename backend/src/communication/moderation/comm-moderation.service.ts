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
  CommModerationRestorationResponseDto,
  CommModerationRestoreDto,
  CommModerationRestrictDto,
  CommModerationRestrictionResponseDto,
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
import { applyModerationRestriction } from './comm-moderation-restrict.helper';
import { applyModerationRestoration } from './comm-moderation-restore.helper';

/**
 * features/feature-09 FR-007, FR-008, FR-011, FR-010, FR-009. Triage, decision,
 * restriction, appeal, appeal outcome and restoration are separate append-only steps,
 * each behind its own capability and a conflict check. A report is never a finding; the
 * case state is derived from the steps. Tenant predicate on every query; each step and
 * its audit row commit in one transaction.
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
      namedVersionIds: dto.named_version_ids,
    });
  }

  /** FR-010: authority checked on admission and again at the effect. */
  restrict(
    t: string,
    actor: string,
    decisionId: string,
    dto: CommModerationRestrictDto,
  ): Promise<CommModerationRestrictionResponseDto> {
    return applyModerationRestriction(
      this.prisma,
      this.grants,
      t,
      actor,
      decisionId,
      dto,
    );
  }

  /** FR-009: every remedy is rechecked; revoked access is never recreated. */
  restore(
    t: string,
    actor: string,
    decisionId: string,
    dto: CommModerationRestoreDto,
  ): Promise<CommModerationRestorationResponseDto> {
    return applyModerationRestoration(
      this.prisma,
      this.grants,
      t,
      actor,
      decisionId,
      dto,
    );
  }

  /** The minimum evidence view. A conflicted actor is refused. */
  async view(
    tenantId: string,
    actorId: string,
    reportId: string,
  ): Promise<CommModerationCaseResponseDto> {
    await this.admit(tenantId, actorId, 'communication.moderation.view');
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
    if (req.capability) await this.admit(tenantId, actorId, req.capability);
    return appendModerationStep(this.prisma, tenantId, actorId, reportId, req);
  }

  private admit(
    tenantId: string,
    actorId: string,
    capability: NonNullable<ModerationStepRequest['capability']>,
  ): Promise<void> {
    return requireCommCapability(this.grants, {
      tenantId,
      organizationId: null,
      actorId,
      capability,
    });
  }
}
