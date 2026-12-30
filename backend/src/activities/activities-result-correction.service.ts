import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { decideResultCorrection } from './graph-activities-policy-helper';
import {
  ACTIVITY_FACTS_PORT,
  type ActivityFactsPort,
  type LeafScope,
} from './activities-facts.port';
import {
  isUniqueViolation,
  writeActivityAudit,
} from './activities-leaf.helper';
import {
  findResultVersionByIntent,
  replayResultRecord,
  resultCorrectionView,
} from './activities-result-replay.helper';

export interface CorrectResultInput {
  base_version: number;
  value: string;
  source_ref: string;
  reason: string;
  intent_id: string;
}

/**
 * FR-004 correction: only the configured corrector (LB-07, none defaulted) may
 * correct, and only against the current source version. Corrections append a
 * new version; prior versions are never rewritten.
 */
@Injectable()
export class ActivitiesResultCorrectionService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ACTIVITY_FACTS_PORT) private readonly facts: ActivityFactsPort,
  ) {}

  async correctResult(
    scope: LeafScope,
    actorUserId: string,
    resultId: string,
    input: CorrectResultInput,
  ) {
    const result = await this.prisma.activity_results.findFirst({
      where: {
        id: resultId,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
      },
      select: { id: true },
    });
    if (!result) throw new NotFoundException('Result not found');
    const replay = await findResultVersionByIntent(
      this.prisma,
      scope,
      input.intent_id,
    );
    if (replay) {
      await replayResultRecord(this.prisma, scope, replay, {
        actorUserId,
        value: input.value,
        source_ref: input.source_ref,
        participationId: null,
        resultId,
        correction: { baseVersion: input.base_version, reason: input.reason },
      });
      return resultCorrectionView(replay);
    }

    const head = await this.prisma.activity_result_versions.findFirst({
      where: {
        result_id: resultId,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
      },
      orderBy: { version: 'desc' },
      select: { version: true },
    });
    const currentVersion = head?.version ?? 0;
    const corrector = await this.facts.readConfiguredCorrector(scope);
    const decision = decideResultCorrection({
      isConfiguredCorrector: corrector !== null && corrector === actorUserId,
      sourceVersion: input.base_version,
      currentVersion,
    });
    if (!decision.allowed) {
      await writeActivityAudit(this.prisma, {
        scope,
        actorUserId,
        action: 'activity.result.correction_refused',
        resourceType: 'activity_result',
        resourceId: resultId,
        status: 'refused',
        changes: { code: decision.code, base_version: input.base_version },
      });
      throw new DomainException(
        decision.code,
        'The result changed after you opened it.',
        {
          current_version: currentVersion,
        },
      );
    }

    const next = currentVersion + 1;
    try {
      return await this.prisma.$transaction(async (tx) => {
        await tx.activity_result_versions.create({
          data: {
            tenant_id: scope.tenantId,
            organization_id: scope.organizationId,
            result_id: resultId,
            version: next,
            corrects_version: currentVersion,
            value: input.value,
            source_ref: input.source_ref,
            reason: input.reason,
            recorded_by: actorUserId,
            intent_id: input.intent_id,
          },
        });
        await writeActivityAudit(tx, {
          scope,
          actorUserId,
          action: 'activity.result.corrected',
          resourceType: 'activity_result',
          resourceId: resultId,
          status: 'success',
          changes: { version: next, corrects_version: currentVersion },
        });
        return resultCorrectionView({
          result_id: resultId,
          version: next,
          corrects_version: currentVersion,
        });
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new DomainException(
          ErrorCode.ACTIVITY_STALE_SOURCE,
          'The result changed after you opened it.',
        );
      }
      throw error;
    }
  }
}
