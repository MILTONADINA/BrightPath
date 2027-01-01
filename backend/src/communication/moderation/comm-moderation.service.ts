import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  COMM_CAPABILITY_GRANTS,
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
import { beforeWrite } from '../../common/errors/before-write.helper';
import { effectAuthority } from './comm-moderation-effect-authority.helper';
import { viewModerationCase } from './comm-moderation-view.helper';
import { requireModerationAuthority } from './comm-moderation-decision.helper';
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
    proven?: boolean,
    sessionId: string | null = null,
  ) {
    return this.step(t, actor, reportId, {
      sessionId,
      secondFactorVerified: proven,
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
    proven?: boolean,
    sessionId: string | null = null,
  ) {
    return this.step(t, actor, reportId, {
      sessionId,
      secondFactorVerified: proven,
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
    proven?: boolean,
    sessionId: string | null = null,
  ) {
    return this.step(t, actor, reportId, {
      sessionId,
      secondFactorVerified: proven,
      kind: 'OUTCOME',
      outcome: dto.outcome,
      reasons: dto.reasons,
      intentId: dto.intent_id,
      capability: 'communication.moderation.appeal.resolve',
      namedVersionIds: dto.named_version_ids,
      reviewedVersion: dto.reviewed_version,
    });
  }

  /** FR-010: authority checked on admission and again at the effect. */
  restrict(
    t: string,
    actor: string,
    decisionId: string,
    dto: CommModerationRestrictDto,
    proven?: boolean,
    sessionId: string | null = null,
  ): Promise<CommModerationRestrictionResponseDto> {
    return applyModerationRestriction(
      this.prisma,
      this.grants,
      t,
      actor,
      decisionId,
      dto,
      proven,
      sessionId,
    );
  }

  /** FR-009: every remedy is rechecked; revoked access is never recreated. */
  restore(
    t: string,
    actor: string,
    decisionId: string,
    dto: CommModerationRestoreDto,
    proven?: boolean,
    sessionId: string | null = null,
  ): Promise<CommModerationRestorationResponseDto> {
    return applyModerationRestoration(
      this.prisma,
      this.grants,
      t,
      actor,
      decisionId,
      dto,
      proven,
      sessionId,
    );
  }

  /** The minimum evidence view. A conflicted actor is refused. */
  view(
    tenantId: string,
    actorId: string,
    reportId: string,
  ): Promise<CommModerationCaseResponseDto> {
    return viewModerationCase(
      this.prisma,
      this.grants,
      tenantId,
      actorId,
      reportId,
    );
  }

  private async step(
    tenantId: string,
    actorId: string,
    reportId: string,
    req: ModerationStepRequest & {
      secondFactorVerified?: boolean;
      sessionId?: string | null;
    },
  ): Promise<CommModerationStepResponseDto> {
    const { secondFactorVerified, sessionId = null, ...step } = req;
    if (step.capability) {
      const ask = {
        tenantId,
        actorId,
        capability: step.capability,
        secondFactorVerified,
      };
      await beforeWrite(() =>
        requireModerationAuthority(this.prisma, this.grants, ask, reportId),
      );
      step.authority = effectAuthority(this.grants, ask, reportId, sessionId);
    }
    return appendModerationStep(this.prisma, tenantId, actorId, reportId, step);
  }
}
